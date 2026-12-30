import { FriendAvatar } from './communityUi';
import { SmartPoster } from './SmartPoster';
import { useMemo, useState } from 'react';

export const MIN_COMMON = 3;
export const TITLE = 'font-galinoy text-[28px] italic leading-none';

/* Affinité : chaque note est comparée à la moyenne de son auteur.
   Un écart moyen de 2 points sur 5 (0,4) vaut 0 %. */
export function affinity(common, myAvg, theirAvg) {
  if (common.length < MIN_COMMON || myAvg == null || theirAvg == null) return null;
  const drift = common.reduce((sum, f) => sum + Math.abs(f.mine - myAvg - (f.theirs - theirAvg)), 0) / common.length;
  return Math.max(0, 1 - drift / 0.4);
}

const hasWidth = (cls) =>
  typeof cls === 'string' && /(?:^|\s)(?:w-|max-w-|basis-|flex-1|grow)/.test(cls);

export function Seat({ name, label, url, color, back }) {
  return (
    <div className={`flex w-[76px] shrink-0 flex-col items-center ${back ? '-translate-y-6 opacity-60' : ''}`}>
      <div className="relative h-[68px] w-[68px]">
        <svg viewBox="0 0 68 68" className="absolute inset-0" fill={color} aria-hidden="true">
          <rect x="2" y="18" width="9" height="40" rx="4.5" opacity=".45" />
          <rect x="57" y="18" width="9" height="40" rx="4.5" opacity=".45" />
          <rect x="12" y="14" width="44" height="40" rx="10" opacity=".18" />
          <rect x="8" y="52" width="52" height="14" rx="7" />
        </svg>
        <div className="absolute left-1/2 top-[34px] -translate-x-1/2 -translate-y-1/2">
          <FriendAvatar name={name} url={url} size={36} />
        </div>
      </div>
      <span className="mt-1 w-full truncate text-center font-outfit text-[12px] font-semibold">{label}</span>
    </div>
  );
}

export function Section({ title, children }) {
  return (
    <section className="border-t border-[var(--theme-border)] pt-6">
      <h2 className={`mb-5 ${TITLE}`}>{title}</h2>
      {children}
    </section>
  );
}

export function Poster({ film, className, onSelect }) {
  const candidates = useMemo(() => {
    const raw = film?.posters?.length ? film.posters : [film?.poster];
    return [...new Set(raw.map((u) => (typeof u === 'string' ? u.trim() : '')).filter(Boolean))];
  }, [film?.posters, film?.poster]);

  const [attempt, setAttempt] = useState(0);
  const src = candidates[attempt] ?? null;
  const clickable = typeof onSelect === 'function';
  const widthCls = hasWidth(className) ? '' : 'w-full';

  const frame = (
    <div className="relative aspect-[2/3] w-full rounded-lg shadow-md">
      <div
        className="h-full w-full overflow-hidden rounded-lg"
        onErrorCapture={(e) => {
          if (e.target?.tagName === 'IMG') {
            setAttempt((n) => (n < candidates.length - 1 ? n + 1 : n));
          }
        }}
      >
        <SmartPoster
          key={`${film?.title || 'film'}-${src || 'tmdb'}`}
          afficheInitiale={src}
          titre={film?.title}
          className="h-full w-full"
        />
      </div>
    </div>
  );

  if (!clickable) {
    return <div className={`${widthCls} ${className || ''}`.trim()}>{frame}</div>;
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(film)}
      aria-label={`Ouvrir la fiche de ${film?.title || 'ce film'}`}
      className={`block cursor-pointer text-left transition-opacity hover:opacity-90 ${widthCls} ${className || ''}`.trim()}
    >
      {frame}
    </button>
  );
}