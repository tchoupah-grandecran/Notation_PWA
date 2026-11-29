import React from 'react';

/**
 * Composant réutilisable pour afficher un tag IMAX si la séance est IMAX.
 * @param {string} salle - Le nom de la salle.
 * @param {string} commentaire - Le commentaire de la séance.
 * @returns {JSX.Element|null} - Le tag IMAX ou null.
 */
export function ImaxTag({ salle, commentaire, compact = false }) {
  // Logique de détection : on cherche "IMAX" dans salle ou commentaire
  const isImax = (salle && salle.toUpperCase().includes('IMAX')) ||
                 (commentaire && commentaire.toUpperCase().includes('IMAX'));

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
