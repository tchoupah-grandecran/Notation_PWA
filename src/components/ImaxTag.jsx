import React from 'react';

/**
 * Composant réutilisable pour afficher un tag IMAX si la séance est IMAX.
 * @param {string} salle - Le nom de la salle.
 * @returns {JSX.Element|null} - Le tag IMAX ou null.
 */
export function ImaxTag({ salle, compact = false }) {
  // Le tag dépend uniquement de la salle, jamais du commentaire du film.
  const normalizedRoom = String(salle || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr-FR');
  const isImax = normalizedRoom === 'salle imax';

  if (!isImax) return null;

  return (
    <span
      className={`film-pill border border-white/10 bg-[#0072ce] font-black uppercase tracking-widest text-white shadow-md ${compact ? 'film-pill-compact' : ''}`}
      style={{
        fontFamily: 'system-ui, sans-serif', // pour un rendu clean du gras
      }}
    >
      IMAX
    </span>
  );
}
