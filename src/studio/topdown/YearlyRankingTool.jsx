import { useMemo, useState } from 'react';
import { ChevronLeft, GripVertical, MessageCircle, Plus } from 'lucide-react';
import FilmPicker from './FilmPicker';
import FilmEditor from './FilmEditor';
import RankingPreview from './RankingPreview';
import { buildSlidePlan, filmKey, findFilm, getPosterUrl, getYearFilms, getYears, isEligible, rankOf, visibleLimit } from './rankingData';
import { emptyDraft, loadDraft, saveDraft } from './rankingStorage';
import '../../Studio.css';
import './YearlyRankingTool.css';

export default function YearlyRankingTool({ historyData = [], onBack }) {
  const [chosenYear, setChosenYear] = useState(null);
  const [list, setList] = useState('top');
  const [cache, setCache] = useState({});
  const [pickerIndex, setPickerIndex] = useState(null);
  const [editorIndex, setEditorIndex] = useState(null);
  const [preview, setPreview] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [dragIndex, setDragIndex] = useState(null);
  const years = useMemo(() => getYears(historyData), [historyData]);
  const currentYear = new Date().getFullYear();
  const year = chosenYear ?? (years.includes(currentYear) ? currentYear : years[0] ?? currentYear);
  const films = useMemo(() => getYearFilms(historyData, year), [historyData, year]);
  const key = `${year}:${list}`;
  const draftOf = (mode) => cache[`${year}:${mode}`] ?? loadDraft(year, mode);
  const draft = draftOf(list);
  const slots = draft.slots;
  const plan = useMemo(() => buildSlidePlan(slots, films, list), [slots, films, list]);
  const currentLimit = visibleLimit(films.length);
  const eligibilityErrors = slots.some(slot => { const f = findFilm(films, slot); return !f || !isEligible(f, list); });
  const canAdd = slots.length < currentLimit;
  const update = (next) => {
    const clean = { ...draft, ...next };
    setCache(old => ({ ...old, [key]: clean }));
    setSaveFailed(!saveDraft(year, list, clean));
  };
  const remove = (index) => { update({ slots: slots.filter((_, i) => i !== index) }); setEditorIndex(null); };
  const move = (from, to) => {
    if (to < 0 || to >= slots.length || from === to) return;
    const changed = [...slots]; const [entry] = changed.splice(from, 1); changed.splice(to, 0, entry);
    update({ slots: changed }); setEditorIndex(to);
  };
  const usedBy = (film) => {
    const match = (mode) => draftOf(mode).slots.some(slot => { const found = findFilm(films, slot); return found && filmKey(found) === filmKey(film); });
    if (match(list)) return `Déjà dans ton ${list.toUpperCase()}`;
    if (match(list === 'top' ? 'down' : 'top')) return `Déjà dans ton ${list === 'top' ? 'DOWN' : 'TOP'}`;
    return '';
  };
  const pick = (film) => {
    if (pickerIndex === null || !isEligible(film, list)) return;
    const nextSlot = { tmdbId: film.tmdbId, titleKey: film.titleKey, comment: '' };
    if (slots.some((slot, i) => i !== pickerIndex && filmKey(findFilm(films, slot)) === filmKey(film))) return;
    const changed = [...slots]; changed[pickerIndex] = nextSlot;
    update({ slots: changed }); setPickerIndex(null); setEditorIndex(null);
  };
  const reset = () => { if (window.confirm(`Vider le ${list.toUpperCase()} ${year} ?`)) update(emptyDraft(list)); };
  return <div className={`td-studio td-${list}`}>
    <header className="td-header"><button type="button" className="td-icon" onClick={onBack} aria-label="Retour au Studio"><ChevronLeft size={22}/></button><h1>MON ANNÉE CINÉ</h1><select aria-label="Année" value={year} onChange={e => { setChosenYear(Number(e.target.value)); setEditorIndex(null); }}>
      {(years.length ? years : [year]).map(y => <option key={y} value={y}>{y}</option>)}
    </select></header>
    <main className="td-main">
      <p className="td-subtitle">{films.length} films uniques vus en {year}</p>
      <div className="td-tabs" role="group" aria-label="Type de classement"><button type="button" className={list === 'top' ? 'active' : ''} aria-pressed={list === 'top'} onClick={() => setList('top')}>TOP</button><button type="button" className={list === 'down' ? 'active' : ''} aria-pressed={list === 'down'} onClick={() => setList('down')}>DOWN</button></div>
      <p className="td-hint">{list === 'top' ? 'Tes films notés 4/5 ou plus' : 'Tes films notés 2/5 ou moins'}</p>
      {saveFailed && <p className="td-error" role="alert">Sauvegarde impossible sur cet appareil.</p>}
      {eligibilityErrors && <p className="td-error" role="alert">Certains films du brouillon ne respectent plus les critères ou sont introuvables. Remplace-les avant l'export.</p>}
      <ol className="td-list">{slots.map((slot, i) => { const film = findFilm(films, slot); const rank = rankOf(i, list, films.length); return <li key={`${filmKey(film)}:${i}`} className="td-row" draggable onDragStart={e => { setDragIndex(i); e.dataTransfer.effectAllowed = 'move'; }} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (dragIndex !== null) move(dragIndex, i); setDragIndex(null); }} onDragEnd={() => setDragIndex(null)}>
        <button type="button" className="td-row-main" onClick={() => setEditorIndex(i)} aria-label={`Modifier le film au rang ${rank}`}>
          <span className="td-rank">{rank}</span>{film?.affiche ? <img className="td-row-poster" src={getPosterUrl(film.affiche)} alt=""/> : <div className="td-poster-missing td-row-poster" aria-hidden="true"/>}
          <span className="td-row-info"><strong>{film?.titre || 'Film introuvable'}</strong><small>{film?.rating == null ? 'Sans note' : `${String(film.rating).replace('.', ',')}/5`}</small></span>
          {slot.comment && <MessageCircle size={17} className="td-comment-mark" aria-label="Avec commentaire"/>}
        </button><span className="td-drag" aria-label="Glisser pour déplacer"><GripVertical size={20}/></span>
      </li>; })}</ol>
      {canAdd && <button type="button" className="td-add" onClick={() => setPickerIndex(slots.length)}><Plus size={19}/> Ajouter un film <span>#{rankOf(slots.length, list, films.length)}</span></button>}
      {!films.length && <p className="td-empty">Aucun film dans l'historique pour cette année.</p>}
      <label className="td-field td-cta">Question finale (facultative)<textarea rows={2} maxLength={90} value={draft.cta} onChange={e => update({ cta: e.target.value })}/><span className="td-count">{draft.cta.length}/90</span></label>
      <button type="button" className="td-reset" onClick={reset}>Réinitialiser ce classement</button>
    </main>
    <footer className="td-bottom"><button type="button" className="td-primary" disabled={!plan.valid} onClick={() => setPreview(true)}>{slots.length < 2 ? 'Choisis au moins 2 films' : eligibilityErrors ? 'Vérifie les films sélectionnés' : `Voir mon carrousel (${slots.length} films)`}</button></footer>
    {pickerIndex !== null && <FilmPicker films={films} list={list} rank={rankOf(pickerIndex, list, films.length)} usedBy={usedBy} onPick={pick} onClose={() => setPickerIndex(null)}/>}
    {editorIndex !== null && slots[editorIndex] && <FilmEditor film={findFilm(films, slots[editorIndex])} slot={slots[editorIndex]} rank={rankOf(editorIndex, list, films.length)} index={editorIndex} length={slots.length} onClose={() => setEditorIndex(null)} onComment={comment => update({ slots: slots.map((slot, i) => i === editorIndex ? { ...slot, comment } : slot) })} onRemove={() => remove(editorIndex)} onMove={move} onChangeFilm={() => { setPickerIndex(editorIndex); setEditorIndex(null); }}/>}
    {preview && <RankingPreview plan={plan} list={list} year={year} cta={draft.cta} onClose={() => setPreview(false)}/>}
  </div>;
}
