import { useEffect, useMemo, useRef, useState } from 'react';
import { getMovieDetailsWithCast, searchTmdbCandidates } from '../../api';
import { loadImage, loadPoster } from '../seance/storyBillet';
import { renderCarousel } from './reviewCanvas';
import '../../StudioHome.css';
import '../seance/SeanceStoryTool.css';
import './ReviewsHub.css';

const TOOLS = [['negatif', 'Négatif'], ['legende', 'Légende'], ['crayon', 'Crayon']];
const TAGS = ['Coup de cœur', 'À revoir', 'Claque visuelle', 'Grande bande-son', 'Émouvant', 'Déroutant', 'Bonne surprise', 'Déception'];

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
  const cast = details?.credits?.cast?.slice(0, 5 - crew.length) || [];
  const people = await Promise.all([
    ...crew.map((p) => ({ ...p, role: 'Réalisation' })),
    ...cast.map((p) => ({ ...p, role: p.character || '' })),
  ].map(async (p) => ({
    name: p.name,
    role: p.role,
    img: p.profile_path ? await loadPoster(`https://image.tmdb.org/t/p/w185${p.profile_path}`) : null,
  })));
  return { synopsis: details?.overview || '', people, poster: found?.affiche };
}

function Editor({ film, scale }) {
  const [tool, setTool] = useState('crayon');
  const [page, setPage] = useState(0);
  const [note, setNote] = useState(String(film.note || '').replace('.', ','));
  const [phrase, setPhrase] = useState('');
  const [comment, setComment] = useState(film.commentaire || '');
  const [tags, setTags] = useState([]);
  const [images, setImages] = useState(() => Array.from({ length: 4 }, () => ({ img: null, caption: '' })));
  const [thumbs, setThumbs] = useState(() => Array(4).fill(''));
  const [customThumb, setCustomThumb] = useState('');
  const [movie, setMovie] = useState(null);
  const [posterImg, setPosterImg] = useState(null);
  const [custom, setCustom] = useState(null);
  const [output, setOutput] = useState(null);
  const [error, setError] = useState('');
  const thumbsRef = useRef(thumbs);
  const customThumbRef = useRef(customThumb);
  thumbsRef.current = thumbs;
  customThumbRef.current = customThumb;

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
  useEffect(() => () => {
    thumbsRef.current.forEach((u) => u && URL.revokeObjectURL(u));
    if (customThumbRef.current) URL.revokeObjectURL(customThumbRef.current);
  }, []);

  const pick = (apply, onPreview) => async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = await loadImage(url);
    if (!img) {
      URL.revokeObjectURL(url);
      setError('Image illisible. Essaie un JPG ou un PNG.');
      return;
    }
    apply(img);
    onPreview?.(url);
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

  return (
    <>
      <div className="avis-print" aria-busy={!ready}>
        {output && <img src={output.urls[page]} alt={`Page ${page + 1} du carrousel`} />}
      </div>
      <div className="avis-strip">
        {[0, 1, 2].map((i) => (
          <button key={i} type="button" aria-label={`Page ${i + 1}`} aria-current={page === i} onClick={() => setPage(i)}>
            {output && <img src={output.urls[i]} alt="" />}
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
          <div className="lab-negatif">
            {images.map((item, i) => (
              <div className="lab-frame" key={i}>
                <label className="lab-frame-pick">
                  <span className="lab-thumb" aria-hidden="true">
                    {thumbs[i] ? <img src={thumbs[i]} alt="" /> : `0${i + 1}`}
                  </span>
                  <span className="lab-frame-meta">
                    <span className="lab-frame-title">{`Vue ${i + 1}`}</span>
                    <span className="lab-frame-sub">{`Page ${i ? 2 : 1}`}</span>
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={pick(
                      (img) => patch(i, { img }),
                      (url) => setThumbs((prev) => {
                        if (prev[i]) URL.revokeObjectURL(prev[i]);
                        const next = [...prev];
                        next[i] = url;
                        return next;
                      }),
                    )}
                  />
                </label>
                <label className="lab-caption">
                  <span className="lab-caption-head">
                    <span>Légende</span>
                    <span>{`${item.caption.length}/24`}</span>
                  </span>
                  <input
                    type="text"
                    maxLength={24}
                    placeholder="—"
                    value={item.caption}
                    onChange={(e) => patch(i, { caption: e.target.value })}
                  />
                </label>
              </div>
            ))}
            <label className="lab-poster">
              <span className="lab-thumb" aria-hidden="true">
                {customThumb ? <img src={customThumb} alt="" /> : 'AF'}
              </span>
              <span className="lab-frame-title">Autre affiche</span>
              <input
                type="file"
                accept="image/*"
                onChange={pick(
                  setCustom,
                  (url) => setCustomThumb((prev) => {
                    if (prev) URL.revokeObjectURL(prev);
                    return url;
                  }),
                )}
              />
            </label>
          </div>
        )}
        {tool === 'legende' && (
          <div className="lab-legende">
            <div className="lab-legende-head">
              <label className="lab-note">
                <span>{`Note / ${scale}`}</span>
                <input type="text" inputMode="decimal" maxLength={4} value={note} onChange={(e) => setNote(e.target.value)} />
              </label>
              <label className="lab-phrase">
                <span className="lab-caption-head">
                  <span>Phrase du billet</span>
                  <span>{`${phrase.length}/70`}</span>
                </span>
                <input type="text" maxLength={70} value={phrase} onChange={(e) => setPhrase(e.target.value)} />
              </label>
            </div>
            <div className="lab-tags">
              <div className="lab-caption-head">
                <span>Mentions</span>
                <span>{`${tags.length}/3`}</span>
              </div>
              <div className="seance-chips">
                {TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className="seance-chip"
                    aria-pressed={tags.includes(tag)}
                    disabled={!tags.includes(tag) && tags.length >= 3}
                    onClick={() => setTags((list) => (list.includes(tag) ? list.filter((t) => t !== tag) : [...list, tag]))}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
        {tool === 'crayon' && (
          <label className="lab-crayon">
            <span className="lab-caption-head">
              <span>Mon avis</span>
              <span>{`${comment.length}/400`}</span>
            </span>
            <textarea
              rows={6}
              maxLength={400}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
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