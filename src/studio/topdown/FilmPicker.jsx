import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { getPosterUrl, isEligible, filmKey } from './rankingData';
const normalize = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export default function FilmPicker({ films, list, rank, usedBy, onPick, onClose }) {
  const [query, setQuery] = useState('');
  const [all, setAll] = useState(false);
  const eligibleCount = films.filter((film) => isEligible(film, list)).length;
  const visible = useMemo(() => films.filter((film) => (all || isEligible(film, list)) && normalize(film.titre).includes(normalize(query.trim())))
    .sort((a, b) => (list === 'top' ? -1 : 1) * ((a.rating ?? (list === 'top' ? -1 : 99)) - (b.rating ?? (list === 'top' ? -1 : 99))) || a.titre.localeCompare(b.titre, 'fr')),
  [films, all, query, list]);
  return <div className="td-modal" role="dialog" aria-modal="true" aria-label="Choisir un film">
    <div className="td-modal-head"><div><h2>CHOISIR UN FILM</h2><p>Position #{rank}</p></div><button type="button" className="td-icon" onClick={onClose} aria-label="Fermer"><X size={20} /></button></div>
    <div className="td-picker-controls"><label className="td-search"><Search size={18}/><input autoFocus value={query} onChange={e => setQuery(e.target.value)} aria-label="Rechercher un film" placeholder="Rechercher un film…" /></label>
      <div className="td-tabs" role="group" aria-label="Filtrer les films"><button type="button" aria-pressed={!all} className={!all ? 'active' : ''} onClick={() => setAll(false)}>Éligibles ({eligibleCount})</button><button type="button" aria-pressed={all} className={all ? 'active' : ''} onClick={() => setAll(true)}>Tous ({films.length})</button></div>
    </div>
    <ul className="td-picker-results">{visible.map(film => { const used = usedBy(film); const eligible = isEligible(film, list); return <li key={filmKey(film)}><button type="button" disabled={Boolean(used) || !eligible} onClick={() => onPick(film)} className="td-result">
      {film.affiche ? <img src={getPosterUrl(film.affiche)} alt="" /> : <div className="td-poster-missing" aria-hidden="true" />}
      <span className="td-result-text"><strong>{film.titre}</strong><span>{film.rating == null ? 'Sans note' : `${String(film.rating).replace('.', ',')}/5`} · vu le {film.date}</span>{used && <em>{used}</em>}{!eligible && <em>Non éligible</em>}</span>
    </button></li>; })}
    {!visible.length && <li className="td-empty">Aucun film trouvé. Essaie la recherche ou le filtre « Tous ».</li>}</ul>
  </div>;
}
