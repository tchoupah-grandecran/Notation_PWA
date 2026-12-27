import { useState, useEffect } from 'react';
import { LoaderCircle, Plus } from 'lucide-react';
import { getMissingPosterFromTMDB } from '../api';

/* Angle stable : un même titre donne toujours la même valeur (0 à 5). */
const tiltOf = (titre = '') =>
  [...String(titre)].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 6;

/**
 * Affiche une affiche de film.
 * Si l'URL fournie est invalide, tente de la récupérer sur TMDB via le titre.
 */
export function SmartPoster({ afficheInitiale, titre, className = 'w-20 h-full', objectFit = 'cover', onMissingPosterClick, isUploadingPoster = false, disableTmdbFallback = false, tmdbLookupStatus = '' }) {
  const [posterUrl, setPosterUrl] = useState(null);
  const hasMissingPosterAction = Boolean(onMissingPosterClick);

  useEffect(() => {
    const hasValidUrl =
      typeof afficheInitiale === 'string' && afficheInitiale.startsWith('http');

    if (hasValidUrl) {
      setPosterUrl(afficheInitiale);
    } else if (hasMissingPosterAction || disableTmdbFallback) {
      setPosterUrl(null);
    } else if (titre) {
      getMissingPosterFromTMDB(titre).then((url) => {
        if (url) setPosterUrl(url);
      });
    }
  }, [afficheInitiale, titre, hasMissingPosterAction, disableTmdbFallback]);

  return (
    <div data-tilt={tiltOf(titre)} className={`${className} bg-white/10 flex-shrink-0 relative overflow-hidden`}>
      {posterUrl ? (
        <img
          src={posterUrl}
          alt={titre}
          className="w-full h-full animate-in fade-in duration-500"
          style={{ objectFit }}
        />
      ) : tmdbLookupStatus === 'searching' ? (
        <div className="flex h-full w-full items-center justify-center"><LoaderCircle size={20} className="animate-spin opacity-45" aria-label="Recherche TMDB en cours"/></div>
      ) : onMissingPosterClick ? null : (
        <div className="w-full h-full flex items-center justify-center text-2xl opacity-50">
          🎬
        </div>
      )}
      {!afficheInitiale && onMissingPosterClick && (
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); onMissingPosterClick(); }}
          disabled={isUploadingPoster}
          aria-label={`Ajouter une affiche pour ${titre || 'ce film'}`}
          title="Ajouter une affiche"
          className="absolute inset-0 z-20 flex items-center justify-center bg-[var(--theme-surface)] text-[var(--theme-text-secondary)] opacity-50 transition hover:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-accent)] disabled:cursor-wait"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-current bg-[var(--theme-bg)] shadow-lg">
            {isUploadingPoster ? <LoaderCircle size={21} className="animate-spin"/> : <Plus size={25} strokeWidth={1.8}/>}
          </span>
        </button>
      )}
    </div>
  );
}