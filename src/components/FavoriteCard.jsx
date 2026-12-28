import { SmartPoster } from './SmartPoster';
import { ChubbyHeart } from './ChubbyHeart';

const formatDate = (value) => {
  const [day, month, year] = String(value || '').split('/').map(Number);
  if (!day || !month || !year) return value || '';
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    .format(new Date(year, month - 1, day));
};

export function FavoriteCard({ film, onClick, onAddPoster, isUploadingPoster, tmdbLookupStatus, repeatCount = 0, className = '' }) {
  const title = film.titre || 'Film sans titre';
  const note = film.note ? String(film.note).replace('.', ',') : '';
  const comment = String(film.commentaire || '').trim();
  const titleSize = title.length > 40 ? 'text-[22px]' : title.length > 20 ? 'text-[28px]' : 'text-[34px]';

  const handleKeyDown = (event) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onClick();
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      aria-label={`${title}, coup de cœur${note ? `, note ${note}` : ''}${repeatCount > 1 ? `, vu ${repeatCount} fois` : ''}${comment ? `. ${comment}` : ''}`}
      className={`relative my-3 cursor-pointer overflow-hidden bg-black text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-accent)] ${className}`}
    >
      {/* Ambiance tirée de l'affiche */}
      {film.affiche && (
        <img
          src={film.affiche}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -left-10 -top-10 h-[calc(100%+5rem)] w-[calc(100%+5rem)] max-w-none object-cover opacity-55 blur-3xl"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/20 to-black/80" />

      <div className="relative mx-auto max-w-[420px] px-6 py-6">
        <div className="flex gap-5">
          {/* La classe aspect-[2/3] active la découpe et l'inclinaison de index.css */}
          <div className="relative aspect-[2/3] w-[48%] max-w-[180px] shrink-0 self-start">
            <SmartPoster
              afficheInitiale={film.affiche}
              titre={film.titre}
              className="h-full w-full object-cover"
              onMissingPosterClick={onAddPoster}
              isUploadingPoster={isUploadingPoster}
              disableTmdbFallback
              tmdbLookupStatus={tmdbLookupStatus}
            />
            {repeatCount > 1 && (
              <span
                style={{ backgroundImage: 'var(--theme-accent-gradient)' }}
                className="absolute -right-1 -top-1 z-10 rounded-full px-2 py-0.5 font-outfit text-[11px] font-bold text-[var(--theme-accent-ink)]"
              >
                x{repeatCount}
              </span>
            )}
          </div>

          <div className="flex min-w-0 flex-1 flex-col py-3">
            <p className="flex items-center gap-1.5 font-outfit text-[12px] font-semibold text-[#ff9d8f]">
              <ChubbyHeart className="h-3.5 w-3.5 shrink-0" />
              Coup de cœur
            </p>
            <h3 className={`mt-2 break-words font-galinoy italic leading-[1.05] ${titleSize}`}>{title}</h3>
            {film.genre && <p className="mt-2 font-outfit text-[12px] text-white/75">{film.genre}</p>}
            <div className="mt-auto">
              {note && <p className="font-galinoy text-[48px] italic leading-none">{note}</p>}
              <p className="mt-2 font-outfit text-[12px] tabular-nums text-white/75">{formatDate(film.date)}</p>
            </div>
          </div>
        </div>

        {comment && (
          <p className="mt-5 whitespace-pre-line break-words text-center font-outfit text-[16px] leading-snug text-[#ffe27a]">
            « {comment} »
          </p>
        )}
      </div>
    </div>
  );
}