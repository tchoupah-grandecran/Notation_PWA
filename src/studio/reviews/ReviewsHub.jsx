import { useEffect, useMemo, useState } from 'react';
import { getMovieDetailsWithCast, searchTmdbCandidates } from '../../api';
import { loadImage, loadPoster } from '../seance/storyBillet';
import { renderCarousel } from './reviewCanvas';
import '../../StudioHome.css';
import '../seance/SeanceStoryTool.css';
import './ReviewsHub.css';

const TOOLS = [['legende', 'Légende'], ['negatif', 'Négatif'], ['crayon', 'Crayon']];
const TAGS = ['Coup de cœur', 'À revoir', 'Claque visuelle', 'Grande bande-son', 'Émouvant', 'Déroutant', 'Bonne surprise', 'Déception'];

/* Vignette d'aperçu (l'URL du fichier est libérée après le chargement). */
const thumbOf = (img) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: 160, height: 160 });
  const side = Math.min(img.width, img.height);
  canvas.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 160, 160);
  return canvas.toDataURL('image/jpeg', 0.8);
};

/* Séances passées et notées, la plus récente d'abord. */
const timeOf = (film) => {
  const [d, m, y] = String(film.date || '').split('/').map(Number);
  const [h, min] = String(film.heure || '').split(/[:h]/).map(Number);
  return new Date(y, m - 1, d, h || 0, min || 0).getTime() || 0;
};
const keyOf = (film) => String(film.sheetRow || `${film.titre}-${film.date}-${film.heure}`);

async function loadMovie(film) {
  let id = film.tmdbId;
  let found = null;
  if (!id || !film.affiche) {
    [found] = await searchTmdbCandidates(film.titre, film.date?.slice(-4));
    id = id || found?.tmdbId;
  }
  const details = id ? await getMovieDetailsWithCast(id) : null;
  const crew = details?.credits?.crew?.filter((p) => p.job === 'Director').slice(0, 1) || [];
  const cast = details?.credits?.cast?.slice(0, 4) || [];
  const people = await Promise.all(cast.map(async (p) => ({
    name: p.name,
    role: p.character || '',
    img: p.profile_path ? await loadPoster(`https://image.tmdb.org/t/p/w185${p.profile_path}`) : null,
  })));
  const minutes = details?.runtime;
  return {
    synopsis: details?.overview || '',
    director: crew[0]?.name || '',
    release: details?.release_date?.split('-').reverse().join('/') || '',
    runtime: minutes ? `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}` : '',
    people,
    poster: found?.affiche,
  };
}

function Editor({ film, scale }) {
  const [tool, setTool] = useState('legende');
  const [page, setPage] = useState(0);
  const [note, setNote] = useState(String(film.note || '').replace('.', ','));
  const [phrase, setPhrase] = useState('');
  const [comment, setComment] = useState(film.commentaire || '');
  const [tags, setTags] = useState([]);
  const [images, setImages] = useState(() => Array.from({ length: 5 }, () => ({ img: null, caption: '' })));
  const [movie, setMovie] = useState(null);
  const [posterImg, setPosterImg] = useState(null);
  const [custom, setCustom] = useState(null);
  const [output, setOutput] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const data = await loadMovie(film).catch(() => ({ synopsis: '', people: [] }));
      const url = film.affiche || data.poster;
      const img = url ? await loadPoster(url) : null;
      if (cancelled) return;
      setPosterImg(img);
      setMovie(data);
    })();
    return () => { cancelled = true; };
  }, [film]);

  /* Les 3 pages sont prêtes avant le toucher : le partage reste lié au geste (iOS). */
  useEffect(() => {
    if (!movie) return undefined;
    let cancelled = false;
    setOutput((current) => current && { ...current, stale: true });
    const timer = setTimeout(async () => {
      try {
        const meta = [
          ['Date', String(film.date || '').replace(/\/20(\d{2})$/, '/$1')],
          ['Heure', film.heure],
          ['Durée', film.duree],
          ['Langue', film.langue],
          ['Séance', film.numero ? `n° ${film.numero}` : ''],
        ].filter(([, value]) => value);
        const canvases = await renderCarousel({
          posterImg: custom || posterImg,
          ticket: { title: film.titre, tags, phrase: phrase.trim(), meta },
          note: note.trim() ? `${note.trim()}/${scale}` : '',
          comment: comment.trim(),
          images,
          synopsis: movie.synopsis || 'Synopsis indisponible.',
          people: movie.people,
          director: movie.director,
          release: movie.release,
          runtime: film.duree || movie.runtime,
          number: film.numero,
          scale,
        });
        const blobs = await Promise.all(canvases.map((c) => new Promise((resolve, reject) => {
          c.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('export'))), 'image/png');
        })));
        if (cancelled) return;
        setError('');
        setOutput({
          files: blobs.map((blob, i) => new File([blob], `avis_${i + 1}.png`, { type: 'image/png' })),
          urls: blobs.map((blob) => URL.createObjectURL(blob)),
        });
      } catch {
        if (!cancelled) setError('Le carrousel n’a pas pu être créé.');
      }
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [film, scale, movie, posterImg, custom, note, phrase, comment, tags, images]);

  const urls = output?.urls;
  useEffect(() => () => urls?.forEach((url) => URL.revokeObjectURL(url)), [urls]);

  const pick = (apply) => async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = await loadImage(url);
    URL.revokeObjectURL(url);
    if (img) apply(img); else setError('Image illisible. Essaie un JPG ou un PNG.');
  };
  const patch = (index, change) => setImages((list) => list.map((item, i) => (i === index ? { ...item, ...change } : item)));

  const share = async () => {
    const download = () => output.files.forEach((file, i) => {
      Object.assign(document.createElement('a'), { href: output.urls[i], download: file.name }).click();
    });
    if (!navigator.canShare?.({ files: output.files })) { download(); return; }
    try {
      await navigator.share({ files: output.files });
    } catch (e) {
      if (e.name !== 'AbortError') download();
    }
  };

  const ready = output && !output.stale;
  const current = output ? Math.min(page, output.urls.length - 1) : 0;

  return (
    <>
      <div className="avis-print" aria-busy={!ready}>
        {output && <img src={output.urls[current]} alt={`Page ${current + 1} du carrousel`} />}
      </div>
      <div className="avis-strip">
        {output?.urls.map((url, i) => (
          <button key={url} type="button" aria-label={`Page ${i + 1}`} aria-current={current === i} onClick={() => setPage(i)}>
            <img src={url} alt="" />
          </button>
        ))}
      </div>

      <div className="seance-tools" role="tablist">
        {TOOLS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tool === id} onClick={() => setTool(id)}>{label}</button>
        ))}
      </div>

      <div className="seance-panel" role="tabpanel">
        {tool === 'negatif' && (
          <>
            {images.map((item, i) => (
              <div className="avis-slot" key={i}>
                <label className="avis-thumb">
                  {item.thumb ? <img src={item.thumb} alt="" /> : <span aria-hidden="true">+</span>}
                  <input type="file" accept="image/*" aria-label={`Choisir l’image ${i + 1}`} onChange={pick((img) => patch(i, { img, thumb: thumbOf(img) }))} />
                </label>
                <div>
                  <div className="avis-slot-head">
                    <span>{`Image ${i + 1} · page ${[1, 2, 3, 3, 3][i]}`}</span>
                    {item.img && <button type="button" onClick={() => patch(i, { img: null, thumb: '' })}>Retirer</button>}
                  </div>
                  <input type="text" aria-label={`Légende de l’image ${i + 1}`} placeholder="Légende" maxLength={24} value={item.caption} onChange={(e) => patch(i, { caption: e.target.value })} />
                </div>
              </div>
            ))}
            <label>Autre affiche<input type="file" accept="image/*" onChange={pick(setCustom)} /></label>
          </>
        )}
        {tool === 'legende' && (
          <>
            <label>{`Note sur ${scale}`}<input type="text" inputMode="decimal" maxLength={4} value={note} onChange={(e) => setNote(e.target.value)} /></label>
            <label>Phrase du billet<input type="text" maxLength={70} value={phrase} onChange={(e) => setPhrase(e.target.value)} /></label>
            <div className="seance-chips">
              {TAGS.map((tag) => (
                <button key={tag} type="button" className="seance-chip" aria-pressed={tags.includes(tag)} disabled={!tags.includes(tag) && tags.length >= 3} onClick={() => setTags((list) => (list.includes(tag) ? list.filter((t) => t !== tag) : [...list, tag]))}>{tag}</button>
              ))}
            </div>
          </>
        )}
        {tool === 'crayon' && (
          <label>
            {`Mon avis (${comment.length}/400)`}
            <textarea rows={5} maxLength={400} value={comment} onChange={(e) => setComment(e.target.value)} />
          </label>
        )}
      </div>

      {error && <p role="alert" className="seance-error">{error}</p>}
      <button type="button" className="atelier-primary" disabled={!ready} onClick={share}>
        {ready ? 'Tirer le carrousel' : 'Développement…'}
      </button>
    </>
  );
}

export default function ReviewsHub({ historyData = [], ratingScale = 5 }) {
  const films = useMemo(() => historyData
    .filter((f) => String(f.note ?? '').trim() && timeOf(f) <= Date.now())
    .sort((a, b) => timeOf(b) - timeOf(a)), [historyData]);
  const [selected, setSelected] = useState('');
  const film = films.find((f) => keyOf(f) === selected) || films[0];

  if (!film) return <div className="seance"><p>Note une séance pour composer ton premier avis.</p></div>;

  return (
    <div className="seance">
      <select className="avis-select" aria-label="Choisir la séance" value={keyOf(film)} onChange={(e) => setSelected(e.target.value)}>
        {films.map((f) => <option key={keyOf(f)} value={keyOf(f)}>{`${f.titre} (${f.date})`}</option>)}
      </select>
      <Editor key={keyOf(film)} film={film} scale={ratingScale} />
    </div>
  );
}