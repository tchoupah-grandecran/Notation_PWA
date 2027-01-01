import { useEffect, useRef, useState } from 'react';
import { H, W, renderBillet } from './storyBillet';
import '../../StudioHome.css'; // bouton Dymo .atelier-primary
import './SeanceStoryTool.css';

const TOOLS = [['negatif', 'Négatif'], ['legende', 'Légende'], ['crayon', 'Crayon']];
const TAGS = ['Très attendu', 'Réalisateur que j’aime', 'Avant-première', 'Tout le monde en parle',
  'Adaptation', 'Découverte', 'Vous me l’avez conseillé', 'Sortie cinéma'];
const MAX_TAGS = 3;
const PHRASE_MAX = 70;

const loadImage = (src) => new Promise((resolve) => {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = src;
});

/* Passe par un blob pour ne pas « tainter » le canvas ; proxy en secours. */
async function loadPoster(url) {
  if (/^(data:|blob:)/.test(url)) return loadImage(url);
  const proxy = import.meta.env.DEV ? '/tmdb-proxy' : '/api/proxy-image';
  for (const src of [url, `${proxy}?url=${encodeURIComponent(url)}`]) {
    try {
      const response = await fetch(src, { mode: 'cors', cache: 'force-cache' });
      if (!response.ok) continue;
      const local = URL.createObjectURL(await response.blob());
      const img = await loadImage(local);
      URL.revokeObjectURL(local);
      if (img) return img;
    } catch { /* source suivante */ }
  }
  return null;
}

const yearOf = (value) => String(value || '').match(/20\d{2}/)?.[0] || String(new Date().getFullYear());

function Field({ label, value, onChange }) {
  return (
    <label>
      {label}
      <input type="text" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export default function SeanceStoryTool({ historyData = [], pendingFilm }) {
  const [form, setForm] = useState(() => ({
    title: pendingFilm?.titre || '',
    date: pendingFilm?.date || new Date().toLocaleDateString('fr-FR'),
    time: pendingFilm?.heure?.replace('h', ':') || '20:00',
    duration: pendingFilm?.duree || '',
    lang: pendingFilm?.langue || 'VOSTFR',
    phrase: '',
  }));
  const [tags, setTags] = useState([]);
  const [tool, setTool] = useState('crayon');
  const [original, setOriginal] = useState(null);
  const [custom, setCustom] = useState(null);
  const [loading, setLoading] = useState(Boolean(pendingFilm?.affiche));
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const previewRef = useRef(null);
  const inputRef = useRef(null);

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const posterImg = custom || original;
  const year = yearOf(form.date);
  const number = historyData.filter((f) => yearOf(f?.date) === year).length + 1;

  useEffect(() => {
    if (!pendingFilm?.affiche) return undefined;
    let cancelled = false;
    loadPoster(pendingFilm.affiche).then((img) => {
      if (cancelled) return;
      setOriginal(img);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [pendingFilm?.affiche]);

  /* L'image est prête avant le toucher : le partage reste lié au geste (iOS). */
  useEffect(() => {
    let cancelled = false;
    setFile(null);
    const meta = [
      ['Date', form.date.replace(/\/20(\d{2})$/, '/$1')],
      ['Heure', form.time],
      ['Durée', form.duration],
      ['Langue', form.lang],
      ['Séance', `n° ${number}`],
    ].filter(([, value]) => value.trim());

    renderBillet({ posterImg, title: form.title.trim(), tags, phrase: form.phrase.trim(), meta })
      .then((canvas) => {
        if (cancelled || !previewRef.current) return;
        previewRef.current.getContext('2d').drawImage(canvas, 0, 0);
        canvas.toBlob((blob) => {
          if (cancelled) return;
          if (!blob) { setError('La story n’a pas pu être créée.'); return; }
          setError('');
          setFile(new File([blob], `story_seance_${number}.png`, { type: 'image/png' }));
        }, 'image/png');
      })
      .catch(() => { if (!cancelled) setError('La story n’a pas pu être créée.'); });
    return () => { cancelled = true; };
  }, [form, tags, posterImg, number]);

  const upload = async (event) => {
    const picked = event.target.files?.[0];
    event.target.value = '';
    if (!picked) return;
    const url = URL.createObjectURL(picked);
    const img = await loadImage(url);
    URL.revokeObjectURL(url);
    if (img) { setCustom(img); setError(''); } else setError('Image illisible. Essaie un JPG ou un PNG.');
  };

  const download = () => {
    const url = URL.createObjectURL(file);
    Object.assign(document.createElement('a'), { href: url, download: file.name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const share = async () => {
    if (!navigator.canShare?.({ files: [file] })) { download(); return; }
    try {
      await navigator.share({ files: [file] });
    } catch (e) {
      if (e.name !== 'AbortError') download();
    }
  };

  const toggle = (tag) => setTags((list) => (
    list.includes(tag) ? list.filter((t) => t !== tag) : [...list, tag].slice(0, MAX_TAGS)
  ));

  return (
    <div className="seance">
      <div className="seance-easel">
        <div className="seance-margin" aria-hidden="true">
          <span>{form.date}</span>
          <span>n° {number}</span>
        </div>
        <div className="seance-print" aria-busy={loading || !file}>
          <canvas ref={previewRef} width={W} height={H} role="img" aria-label={`Aperçu de la story ${form.title}`} />
        </div>
      </div>

      <div className="seance-tools" role="tablist">
        {TOOLS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tool === id} onClick={() => setTool(id)}>{label}</button>
        ))}
      </div>

      <div className="seance-panel" role="tabpanel">
        {tool === 'negatif' && (
          <div className="seance-chips">
            <button type="button" className="seance-chip" onClick={() => inputRef.current?.click()}>Changer l’affiche</button>
            {custom && <button type="button" className="seance-chip" onClick={() => setCustom(null)}>Revenir à l’originale</button>}
          </div>
        )}
        {tool === 'legende' && (
          <>
            <Field label="Titre" value={form.title} onChange={set('title')} />
            <div className="seance-row">
              <Field label="Date" value={form.date} onChange={set('date')} />
              <Field label="Heure" value={form.time} onChange={set('time')} />
            </div>
            <div className="seance-row">
              <Field label="Durée" value={form.duration} onChange={set('duration')} />
              <Field label="Langue" value={form.lang} onChange={set('lang')} />
            </div>
          </>
        )}
        {tool === 'crayon' && (
          <>
            <div className="seance-chips">
              {TAGS.map((tag) => (
                <button key={tag} type="button" className="seance-chip" aria-pressed={tags.includes(tag)} disabled={!tags.includes(tag) && tags.length >= MAX_TAGS} onClick={() => toggle(tag)}>{tag}</button>
              ))}
            </div>
            <label>
              Phrase personnelle ({form.phrase.length}/{PHRASE_MAX})
              <input type="text" value={form.phrase} maxLength={PHRASE_MAX} onChange={(e) => set('phrase')(e.target.value)} />
            </label>
          </>
        )}
      </div>

      <input ref={inputRef} type="file" accept="image/*" onChange={upload} hidden />
      {error && <p role="alert" className="seance-error">{error}</p>}

      <button type="button" className="atelier-primary" onClick={share} disabled={!file || loading || !form.title.trim()}>
        {file && !loading ? 'Tirer la story' : 'Développement…'}
      </button>
    </div>
  );
}