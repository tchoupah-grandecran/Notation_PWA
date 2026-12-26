import { useMemo, useState } from 'react';
import FilmPicker from './FilmPicker';
import FilmEditor from './FilmEditor';
import RankingPreview from './RankingPreview';
import { buildSlidePlan, filmKey, findFilm, getPosterUrl, getYearFilms, getYears, isEligible, rankOf, visibleLimit } from './rankingData';
import { buildStatsCarouselData } from './rankingCanvas';
import { emptyDraft, loadDraft, saveDraft } from './rankingStorage';
import '../../Studio.css';
import './YearlyRankingTool.css';
import PuzzleBoard from './PuzzleBoard';

export default function YearlyRankingTool({ historyData = [], ratingScale = 5, onBack }) {
  const [chosenYear, setChosenYear] = useState(null);
  const [list, setList] = useState('top'); // 'top' | 'down' | 'stats'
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

  const isStatsMode = list === 'stats';
  const rankingList = isStatsMode ? 'top' : list;

  const key = `${year}:${rankingList}`;
  const draftOf = (mode) => cache[`${year}:${mode}`] ?? loadDraft(year, mode);
  const draft = draftOf(rankingList);
  const slots = draft.slots;

  const rankingPlan = useMemo(() => buildSlidePlan(slots, films, rankingList), [slots, films, rankingList]);
  const statsData = useMemo(() => {
    const { slides, stats } = buildStatsCarouselData(year, historyData, { ratingScale });
    return { slides, stats, valid: stats.totalFilms > 0 };
  }, [year, historyData, ratingScale]);

  const activePlan = isStatsMode ? statsData : rankingPlan;
  const currentLimit = visibleLimit(films.length);
  const eligibilityErrors = !isStatsMode && slots.some((slot) => {
    const f = findFilm(films, slot);
    return !f || !isEligible(f, rankingList);
  });
  const canAdd = !isStatsMode && slots.length < currentLimit;

  const update = (next) => {
    const clean = { ...draft, ...next };
    setCache((old) => ({ ...old, [key]: clean }));
    setSaveFailed(!saveDraft(year, rankingList, clean));
  };

  const remove = (index) => {
    update({ slots: slots.filter((_, i) => i !== index) });
    setEditorIndex(null);
  };

  const move = (from, to) => {
    if (to < 0 || to >= slots.length || from === to) return;
    const changed = [...slots];
    const [entry] = changed.splice(from, 1);
    changed.splice(to, 0, entry);
    update({ slots: changed });
    setEditorIndex(to);
  };

  const usedBy = (film) => {
    const match = (mode) => draftOf(mode).slots.some((slot) => {
      const found = findFilm(films, slot);
      return found && filmKey(found) === filmKey(film);
    });
    if (match(rankingList)) return `Déjà dans ton ${rankingList.toUpperCase()}`;
    if (match(rankingList === 'top' ? 'down' : 'top')) return `Déjà dans ton ${rankingList === 'top' ? 'DOWN' : 'TOP'}`;
    return '';
  };

  const pick = (film) => {
    if (pickerIndex === null || !isEligible(film, rankingList)) return;
    const nextSlot = { tmdbId: film.tmdbId, titleKey: film.titleKey, comment: '' };
    if (slots.some((slot, i) => i !== pickerIndex && filmKey(findFilm(films, slot)) === filmKey(film))) return;
    const changed = [...slots];
    changed[pickerIndex] = nextSlot;
    update({ slots: changed });
    setPickerIndex(null);
    setEditorIndex(null);
  };

  const reset = () => {
    if (window.confirm(`Vider le ${rankingList.toUpperCase()} ${year} ?`)) update(emptyDraft(rankingList));
  };

return (
    <div className={`td-studio td-${list}`}>
      <main className="td-main">
        <div className="td-tabs" role="group" aria-label="Type de carrousel">
          {[['top', 'Top'], ['down', 'Down'], ['stats', 'Bilan']].map(([id, label]) => (
            <button key={id} type="button" className={list === id ? 'active' : ''} aria-pressed={list === id} onClick={() => setList(id)}>{label}</button>
          ))}
          <select aria-label="Année" value={year} onChange={(e) => { setChosenYear(Number(e.target.value)); setEditorIndex(null); }}>
            {(years.length ? years : [year]).map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        {!isStatsMode && slots.length === 0 && (
          <p className="td-hint">{list === 'top' ? 'Films notés 4/5 ou plus' : 'Films notés 2/5 ou moins'}</p>
        )}

        {!isStatsMode && saveFailed && <p className="td-error" role="alert">Sauvegarde impossible sur cet appareil.</p>}
        {!isStatsMode && eligibilityErrors && (
          <p className="td-error" role="alert">Certains films ne respectent plus les critères ou sont introuvables. Remplace-les avant l’export.</p>
        )}

        {isStatsMode ? (
          <dl className="td-stats">
            {[
              ['Séances vues', statsData.stats.totalFilms],
              ['Films uniques', statsData.stats.uniqueFilms],
              ['Revisionnages', statsData.stats.rewatchSessions],
              ['Moyenne', statsData.stats.average != null ? `${statsData.stats.average.toFixed(1).replace('.', ',')}/${ratingScale}` : '—'],
              ['En VO', statsData.stats.voPct == null ? '—' : `${statsData.stats.voPct} %`],
              ['Capucines', statsData.stats.capucinesCount],
              ['Le plus long', statsData.stats.longestFilms[0]?.titre || '—'],
              ['Le plus court', statsData.stats.shortestFilms[0]?.titre || '—'],
            ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
        ) : (
          <PuzzleBoard
            key={`${year}-${list}`}
            films={films}
            list={rankingList}
            slots={slots}
            limit={currentLimit}
            usedBy={usedBy}
            onChange={(next) => { update({ slots: next }); setEditorIndex(null); }}
            onEdit={setEditorIndex}
            onBrowse={() => setPickerIndex(slots.length)}
          />
        )}

        {!films.length && <p className="td-empty">Aucun film dans l’historique pour cette année.</p>}

        <label className="td-field">
          Question finale (facultative)
          <textarea rows={2} maxLength={90} value={draft.cta} onChange={(e) => update({ cta: e.target.value })} />
          <span className="td-count">{draft.cta.length}/90</span>
        </label>

        {!isStatsMode && <button type="button" className="td-reset" onClick={reset}>Réinitialiser ce classement</button>}
      </main>

      {(isStatsMode || slots.length >= 2) && <footer className="td-bottom">
        <button type="button" className="td-primary" disabled={!activePlan.valid} onClick={() => setPreview(true)}>
          {isStatsMode
            ? films.length ? 'Voir le carrousel' : 'Aucun film cette année'
            : slots.length < 2 ? 'Choisis au moins 2 films'
              : eligibilityErrors ? 'Vérifie les films sélectionnés'
                : `Voir le carrousel (${slots.length} films)`}
        </button>
      </footer>}

      {!isStatsMode && pickerIndex !== null && (
        <FilmPicker films={films} list={rankingList} rank={rankOf(pickerIndex, rankingList, films.length)} usedBy={usedBy} onPick={pick} onClose={() => setPickerIndex(null)} />
      )}

      {!isStatsMode && editorIndex !== null && slots[editorIndex] && (
        <FilmEditor
          historyData={historyData}
          year={year}
          film={findFilm(films, slots[editorIndex])}
          slot={slots[editorIndex]}
          rank={rankOf(editorIndex, rankingList, films.length)}
          index={editorIndex}
          length={slots.length}
          onClose={() => setEditorIndex(null)}
          onComment={(comment) => update({ slots: slots.map((slot, i) => (i === editorIndex ? { ...slot, comment } : slot)) })}
          onRemove={() => remove(editorIndex)}
          onMove={move}
          onChangeFilm={() => { setPickerIndex(editorIndex); setEditorIndex(null); }}
        />
      )}

      {preview && (
        <RankingPreview plan={activePlan} list={list} year={year} cta={draft.cta} stats={isStatsMode ? statsData.stats : undefined} onClose={() => setPreview(false)} />
      )}
    </div>
  );
}
