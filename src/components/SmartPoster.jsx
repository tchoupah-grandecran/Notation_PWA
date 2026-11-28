import { useState, useEffect } from 'react';
import { getMissingPosterFromTMDB } from '../api';

/**
 * Affiche une affiche de film.
 * Si l'URL fournie est invalide, tente de la récupérer sur TMDB via le titre.
 */
export function SmartPoster({ afficheInitiale, titre, className = 'w-20 h-full', objectFit = 'cover', onMissingPosterClick }) {
  const [posterUrl, setPosterUrl] = useState(null);

  useEffect(() => {
    const hasValidUrl =
      typeof afficheInitiale === 'string' && afficheInitiale.startsWith('http');

    if (hasValidUrl) {
      setPosterUrl(afficheInitiale);
    } else if (titre) {
      getMissingPosterFromTMDB(titre).then((url) => {
        if (url) setPosterUrl(url);
      });
    }
  }, [afficheInitiale, titre]);

  return (
    <div className={`${className} bg-white/10 flex-shrink-0 relative overflow-hidden`}>
      {posterUrl ? (
        <img
          src={posterUrl}
          alt={titre}
          className="w-full h-full animate-in fade-in duration-500"
          style={{ objectFit }}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-2xl opacity-50">
          🎬
        </div>
      )}
      {!afficheInitiale && onMissingPosterClick && (
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); onMissingPosterClick(); }}
          aria-label={`Ajouter une affiche pour ${titre || 'ce film'}`}
          title="Ajouter une affiche"
          className="absolute bottom-3 right-3 z-20 flex min-h-11 items-center gap-2 rounded-full border border-white/25 bg-black/65 px-3 text-[11px] font-semibold text-white shadow-lg backdrop-blur-md transition hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
        >
          <span aria-hidden="true">＋</span><span>Ajouter une affiche</span>
        </button>
      )}
    </div>
  );
}
