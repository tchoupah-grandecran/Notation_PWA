import { useEffect, useRef } from 'react';
import { ArrowDown, ArrowUp, RefreshCw, Trash2, X } from 'lucide-react';
import { getPosterUrl } from './rankingData';
export default function FilmEditor({ film, slot, rank, index, length, onComment, onRemove, onChangeFilm, onMove, onClose }) {
  const closeRef = useRef(null);
  useEffect(() => { closeRef.current?.focus(); const onKey = e => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', onKey); return () => document.removeEventListener('keydown', onKey); }, [onClose]);
  return <div className="td-shade" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}><section className="td-sheet" role="dialog" aria-modal="true" aria-label={`Modifier le film au rang ${rank}`}>
    <div className="td-sheet-top"><span>RANG #{rank}</span><button type="button" ref={closeRef} className="td-icon" onClick={onClose} aria-label="Fermer"><X size={19}/></button></div>
    <div className="td-sheet-film">{film?.affiche ? <img src={getPosterUrl(film.affiche)} alt=""/> : <div className="td-poster-missing"/>}<div><h2>{film?.titre || 'Film introuvable'}</h2><p>{film?.rating == null ? 'Sans note' : `${String(film.rating).replace('.', ',')}/5`}</p></div></div>
    <label className="td-field">Ton avis (facultatif)<textarea rows={4} maxLength={180} value={slot.comment || ''} onChange={e => onComment(e.target.value)} placeholder="Ce que tu as pensé du film…"/><span className="td-count">{(slot.comment || '').length}/180</span></label>
    <div className="td-sheet-move"><button type="button" onClick={() => onMove(index, index - 1)} disabled={index === 0}><ArrowUp size={17}/> Monter</button><button type="button" onClick={() => onMove(index, index + 1)} disabled={index === length - 1}><ArrowDown size={17}/> Descendre</button></div>
    <button type="button" className="td-outline" onClick={onChangeFilm}><RefreshCw size={17}/> Changer de film</button>
    <button type="button" className="td-danger" onClick={onRemove}><Trash2 size={17}/> Retirer du classement</button>
  </section></div>;
}
