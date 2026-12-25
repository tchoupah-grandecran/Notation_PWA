import { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, Heart, RefreshCw, Trash2, X } from 'lucide-react';
import { getPosterUrl } from './rankingData';
import './FilmEditor.css';

const marked = (v) => v === true || ['1', 'oui', 'true'].includes(String(v ?? '').toLowerCase());
const norm = (v) => String(v || '').trim().toLowerCase();

export default function FilmEditor({ film, slot, historyData = [], year, rank, index, length, onComment, onRemove, onChangeFilm, onMove, onClose }) {
  const closeRef = useRef(null);
  useEffect(() => { closeRef.current?.focus(); }, []);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Séances de l'année pour ce film (lecture seule).
  const viewings = film ? historyData.filter((h) => String(h.date || '').endsWith(String(year))
    && ((film.tmdbId && String(h.tmdbId) === String(film.tmdbId)) || norm(h.titre) === norm(film.titre))) : [];
  const seen = viewings.find((h) => h.commentaire) || viewings[0] || {};
  const memory = seen.commentaire || '';
  const comment = slot.comment || '';

  const facts = [
    ['Vu le', seen.date || film?.date], ['Heure', seen.heure], ['Salle', seen.salle],
    ['Siège', seen.siege], ['Langue', seen.langue], ['Durée', seen.duree], ['Genre', seen.genre],
  ].filter(([, value]) => value);

  return (
    <div className="td-shade" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="fe" role="dialog" aria-modal="true" aria-label={`${film?.titre || 'Film'}, rang ${rank}`}>
        <div className="fe-scroll">
          <header className="fe-head">
            <div className="fe-poster">
              {film?.affiche && <img src={getPosterUrl(film.affiche)} alt="" />}
              <span>{rank}</span>
            </div>
            <div className="fe-title">
              <h2>{film?.titre || 'Film introuvable'}</h2>
              <p className="fe-note">{film?.rating == null ? 'Sans note' : <>{String(film.rating).replace('.', ',')}<small>/5</small></>}</p>
              {viewings.some((h) => marked(h.coupDeCoeur)) && <p className="fe-tag"><Heart size={14} fill="currentColor" /> Coup de cœur</p>}
              {viewings.some((h) => marked(h.capucine)) && <p className="fe-tag">Capucine</p>}
              {viewings.length > 1 && <p className="fe-tag">Vu {viewings.length} fois en {year}</p>}
            </div>
            <button type="button" ref={closeRef} className="td-icon" onClick={onClose} aria-label="Fermer"><X size={19} /></button>
          </header>

          {memory
            ? <blockquote className="fe-memory">“{memory}”</blockquote>
            : <p className="fe-empty">Tu n’avais pas laissé de commentaire.</p>}

          <dl className="fe-facts">
            {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>

          <label className="td-field">
            Texte affiché dans le carrousel
            <textarea rows={3} maxLength={180} value={comment} onChange={(e) => onComment(e.target.value)} placeholder="Pourquoi cette place ?" />
            <span className="td-count">{comment.length}/180</span>
          </label>
          {memory && !comment && (
            <button type="button" className="fe-link" onClick={() => onComment(memory.slice(0, 180))}>Reprendre mon commentaire</button>
          )}

          <div className="fe-actions">
            <button type="button" className="fe-link" onClick={onChangeFilm}><RefreshCw size={15} /> Changer de film</button>
            <button type="button" className="fe-link fe-danger" onClick={onRemove}><Trash2 size={15} /> Retirer</button>
          </div>
        </div>

        <footer className="fe-foot">
          <button type="button" className="td-icon" onClick={() => onMove(index, index - 1)} disabled={index === 0} aria-label="Déplacer d’une case avant"><ArrowLeft size={19} /></button>
          <button type="button" className="td-primary" onClick={onClose}>Confirmer au rang {rank}</button>
          <button type="button" className="td-icon" onClick={() => onMove(index, index + 1)} disabled={index === length - 1} aria-label="Déplacer d’une case après"><ArrowRight size={19} /></button>
        </footer>
      </section>
    </div>
  );
}