import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { SmartPoster } from './SmartPoster';
import { TRAITS, buildPortrait, readAppTheme, renderAffiche } from '../utils/afficheCine';

const STORAGE_KEY = 'grandecran_affiche';
const RULE = 'color-mix(in srgb, var(--theme-border) 55%, transparent)';

const readChoices = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return { hidden: Array.isArray(saved.hidden) ? saved.hidden : [], heroKey: saved.heroKey || null };
  } catch {
    return { hidden: [], heroKey: null };
  }
};

/* L'image est prête avant le toucher : le partage reste lié au geste (iOS). */
function useAffiche(options) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState(false);
  const signature = options ? JSON.stringify(options) : '';

  useEffect(() => {
    if (!options) return undefined;
    let cancelled = false;
    let url = null;
    setError(false);
    setResult((current) => current && { ...current, stale: true });
    renderAffiche(options)
      .then(({ blob, spots }) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setResult({ url, spots, file: new File([blob], `mon-affiche-${options.format}.png`, { type: 'image/png' }) });
      })
      .catch(() => { if (!cancelled) setError(true); });
    return () => {
      cancelled = true;
      if (url) setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
  }, [signature]); // eslint-disable-line react-hooks/exhaustive-deps

  return { result, error };
}

function Choice({ active, onClick, label, children }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className="flex flex-col items-center gap-2 font-outfit text-[12px] font-semibold" style={{ color: active ? 'var(--theme-accent)' : 'var(--theme-text-secondary)' }}>
      {children}
      {label}
    </button>
  );
}

function Editor({ portrait, hero, choices, onChange, theme, target, onClose }) {
  const [tab, setTab] = useState('format');
  const [format, setFormat] = useState('story');
  const [mode, setMode] = useState(theme.mode);
  const { result, error } = useAffiche({ portrait, hero, hidden: choices.hidden, format, mode, palette: theme.palette });
  const ready = result && !result.stale;
  const closeRef = useRef(null);

  useEffect(() => {
    closeRef.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const download = () => {
    Object.assign(document.createElement('a'), { href: result.url, download: result.file.name }).click();
  };
  const share = async () => {
    if (!navigator.canShare?.({ files: [result.file] })) return download();
    try {
      await navigator.share({ files: [result.file] });
    } catch (e) {
      if (e.name !== 'AbortError') download();
    }
  };
  const toggle = (id) => onChange({
    ...choices,
    hidden: choices.hidden.includes(id) ? choices.hidden.filter((item) => item !== id) : [...choices.hidden, id],
  });

  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby="affiche-title" className="fixed inset-0 z-[10000] flex flex-col" style={{ background: 'var(--theme-bg)', color: 'var(--theme-text)' }}>
      <header className="flex items-center justify-between px-4 pt-[calc(env(safe-area-inset-top,0px)+.5rem)] pb-2">
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Fermer" className="w-11 h-11 flex items-center justify-center"><X size={22} strokeWidth={1.75} /></button>
        <h2 id="affiche-title" className="font-galinoy italic text-[26px] leading-none">Ton affiche</h2>
        <span className="w-11" />
      </header>

      <div className="flex-1 min-h-0 flex items-center justify-center px-6 py-3">
        {result
          ? <img src={result.url} alt="Aperçu de ton affiche" className="max-w-full max-h-full rounded-2xl transition-opacity" style={{ opacity: ready ? 1 : 0.5, boxShadow: '0 24px 60px rgba(0,0,0,.35)' }} />
          : <p role="status" className="font-outfit text-[13px] opacity-60">{error ? 'L’image n’a pas pu être créée. Ferme puis réessaie.' : 'Préparation de ton affiche…'}</p>}
      </div>

      <div className="rounded-t-[28px] px-5 pt-1 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] w-full max-w-[560px] mx-auto" style={{ background: 'var(--theme-surface)' }}>
        <div role="tablist" className="flex justify-around">
          {[['format', 'Format'], ['film', 'Coup de cœur'], ['credits', 'Générique']].map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className="min-h-11 font-outfit text-[14px] border-b-2" style={{ borderColor: tab === id ? 'var(--theme-accent)' : 'transparent', opacity: tab === id ? 1 : 0.6, fontWeight: tab === id ? 600 : 400 }}>{label}</button>
          ))}
        </div>

        <div className="h-[136px] flex items-center overflow-auto scrollbar-hide">
          {tab === 'format' && (
            <div className="flex items-end justify-center gap-7 w-full">
              {[['story', 'Story', 36, 64], ['post', 'Post', 48, 60]].map(([id, label, w, h]) => (
                <Choice key={id} active={format === id} onClick={() => setFormat(id)} label={label}>
                  <span className="block rounded-md border-2 border-current" style={{ width: w, height: h }} />
                </Choice>
              ))}
              <span className="h-16 w-px" style={{ background: RULE }} />
              {[['dark', 'Sombre', '#100d0b'], ['light', 'Clair', '#f3ebe1']].map(([id, label, bg]) => (
                <Choice key={id} active={mode === id} onClick={() => setMode(id)} label={label}>
                  <span className="block w-11 h-11 rounded-full border" style={{ background: bg, borderColor: 'var(--theme-text-secondary)', outline: mode === id ? '2px solid var(--theme-accent)' : 'none', outlineOffset: 3 }} />
                </Choice>
              ))}
            </div>
          )}
          {tab === 'film' && (
            <div className="flex gap-3 w-max mx-auto px-1">
              {portrait.candidates.map((film) => (
                <button key={film.key} type="button" aria-pressed={hero?.key === film.key} aria-label={film.title} onClick={() => onChange({ ...choices, heroKey: film.key })} className="w-[70px] h-[105px] flex-shrink-0 rounded-md overflow-hidden" style={{ outline: hero?.key === film.key ? '2px solid var(--theme-accent)' : 'none', outlineOffset: 2, opacity: hero?.key === film.key ? 1 : 0.6 }}>
                  <SmartPoster afficheInitiale={film.poster} titre={film.title} className="w-full h-full" />
                </button>
              ))}
            </div>
          )}
          {tab === 'credits' && (
            <div className="grid grid-cols-2 gap-x-4 w-full self-start pt-1">
              {TRAITS.map(([id, label]) => (
                <label key={id} className="flex items-center justify-between min-h-8 border-b font-outfit text-[13px]" style={{ borderColor: RULE }}>
                  {label}
                  <input type="checkbox" checked={!choices.hidden.includes(id)} onChange={() => toggle(id)} className="w-[18px] h-[18px]" style={{ accentColor: 'var(--theme-accent)' }} />
                </label>
              ))}
            </div>
          )}
        </div>

        <button type="button" onClick={share} disabled={!ready} className="w-full min-h-[52px] rounded-full font-outfit text-[15px] font-semibold disabled:opacity-50" style={{ background: 'var(--theme-accent)', color: 'var(--theme-bg)' }}>
          {ready ? 'Partager' : 'Préparation…'}
        </button>
      </div>
    </div>,
    target,
  );
}

export function ProfilCine({ summary, userName, scale = 5, dashView, periodLabel, onSelectFilm }) {
  const sectionRef = useRef(null);
  const [theme, setTheme] = useState(null);
  const [target, setTarget] = useState(null);
  const [editing, setEditing] = useState(false);
  const [choices, setChoices] = useState(readChoices);

  /* Suit le thème et la palette de l'application. */
  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;
    const next = readAppTheme(node);
    setTarget(node.closest('[data-theme]') || document.body);
    setTheme((current) => (current?.mode === next.mode && current?.palette === next.palette ? current : next));
  });

  const portrait = buildPortrait({ summary, scale: Number(scale), dashView, periodLabel, userName });
  const hero = portrait.candidates.find((f) => f.key === choices.heroKey) || portrait.defaultHero;
  const { result, error } = useAffiche(theme && { portrait, hero, hidden: choices.hidden, format: 'post', ...theme });

  const save = (next) => {
    setChoices(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* stockage indisponible */ }
  };

  return (
    <section ref={sectionRef} className="max-w-[560px] mx-auto mt-14 py-8 border-t" style={{ borderColor: RULE }}>
      <h2 className="font-outfit text-[14px] font-semibold">Mon profil ciné</h2>

      <div className="relative -mx-5 mt-2 aspect-[4/5]">
        {result ? (
          <>
            <img src={result.url} alt={`Affiche de ton profil ciné. ${portrait.subtitle}.`} className="w-full h-full" />
            {result.spots.map(({ film, x, y, w, h }) => (
              <button key={film.key} type="button" aria-label={`Ouvrir la fiche de ${film.title}`} onClick={() => onSelectFilm?.(film.latestRatedSession || film.latestSession)} className="absolute" style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }} />
            ))}
          </>
        ) : (
          <p role="status" className="absolute inset-0 flex items-center justify-center font-outfit text-[13px] opacity-60">
            {error ? 'Ton affiche n’a pas pu être créée.' : 'Préparation de ton affiche…'}
          </p>
        )}
      </div>

      <div className="text-center mt-2">
        <button type="button" onClick={() => setEditing(true)} disabled={!theme} className="min-h-11 font-outfit text-[13px] font-semibold underline underline-offset-4" style={{ color: 'var(--theme-accent)' }}>
          Modifier et partager
        </button>
      </div>

      {editing && <Editor portrait={portrait} hero={hero} choices={choices} onChange={save} theme={theme} target={target} onClose={() => setEditing(false)} />}
    </section>
  );
}