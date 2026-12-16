import { useState } from 'react';
import { X } from 'lucide-react';
import { getPosterUrl, isEligible } from './rankingData';

export default function FilmPicker({ films, list, usedBy, onPick, onClose }) {
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const sign = list === 'top' ? -1 : 1;
  const visible = films
    .filter((f) => (showAll || isEligible(f, list)) && f.titre.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => sign * ((a.rating ?? 99) - (b.rating ?? 99)) || a.titre.localeCompare(b.titre));

  return (
    <div role="dialog" aria-modal="true" aria-label="Choisir un film" className="fixed inset-0 z-[200] flex flex-col bg-[#0C0C0E] text-white">
      <div className="space-y-3 border-b border-white/10 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+1rem)]">
        <div className="flex gap-2">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher un film" aria-label="Rechercher un film" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-3 font-outfit text-base outline-none focus:border-[var(--theme-accent)]" />
          <button type="button" onClick={onClose} aria-label="Fermer" className="grid h-12 w-12 place-items-center rounded-full bg-white/5"><X size={18} /></button>
        </div>
        <label className="flex items-center gap-2 font-outfit text-sm text-white/70">
          <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} className="accent-[var(--theme-accent)]" />
          Afficher tous les films de l’année
        </label>
      </div>
      <ul className="flex-1 overflow-y-auto px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        {visible.map((film) => {
          const used = usedBy(film);
          return (
            <li key={`${film.tmdbId}-${film.titleKey}`}>
              <button type="button" disabled={Boolean(used)} onClick={() => onPick(film)} className="flex w-full items-center gap-3 border-b border-white/5 py-2 text-left disabled:opacity-35">
                {film.affiche ? <img src={getPosterUrl(film.affiche)} alt="" loading="lazy" className="h-16 w-11 rounded object-cover" /> : <span className="h-16 w-11 rounded bg-white/10" />}
                <span className="min-w-0 flex-1 font-outfit">
                  <span className="block truncate text-sm font-semibold">{film.titre}</span>
                  <span className="block text-xs text-white/50">{film.rating === null ? 'Sans note' : `${film.rating}/5`}, vu le {film.date}{used ? `, ${used}` : ''}</span>
                </span>
              </button>
            </li>
          );
        })}
        {visible.length === 0 && <li className="py-8 text-center font-outfit text-sm text-white/50">Aucun film. Cochez « Afficher tous les films » pour élargir.</li>}
      </ul>
    </div>
  );
}