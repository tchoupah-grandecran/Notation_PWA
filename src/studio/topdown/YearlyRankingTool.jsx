import { useMemo, useState } from 'react';
import { ChevronLeft, GripVertical, MessageCircle, Plus } from 'lucide-react';
import FilmPicker from './FilmPicker';
import FilmEditor from './FilmEditor';
import RankingPreview from './RankingPreview';
import { buildSlidePlan, filmKey, findFilm, getPosterUrl, getYearFilms, getYears, isEligible, rankOf, visibleLimit } from './rankingData';
import { buildStatsCarouselData } from './rankingCanvas';
import { emptyDraft, loadDraft, saveDraft } from './rankingStorage';
import '../../Studio.css';
import './YearlyRankingTool.css';

function parseDurationMinutes(duree) {
  if (!duree) return null;
  const str = String(duree).toLowerCase().replace(/\s/g, '');
  if (str.includes('h')) {
    const parts = str.split('h');
    const mins = (parseInt(parts[0], 10) || 0) * 60 + (parseInt(parts[1], 10) || 0);
    return mins > 0 ? mins : null;
  }
  const num = parseInt(str, 10);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function computeYearStatsForTool(year, yearFilms = []) {
  const notes = yearFilms
    .map((f) => parseFloat(String(f.note ?? f.rating ?? '').replace(',', '.')))
    .filter((n) => Number.isFinite(n) && n > 0);
  const average = notes.length > 0 ? notes.reduce((a, b) => a + b, 0) / notes.length : null;

  const timed = yearFilms
    .map((f) => ({ titre: f.titre, minutes: parseDurationMinutes(f.duree) }))
    .filter((f) => f.minutes != null);
  const totalMinutes = timed.reduce((acc, f) => acc + f.minutes, 0);
  const avgDuration = timed.length > 0 ? Math.round(totalMinutes / timed.length) : 0;

  const longestFilms = [...timed].sort((a, b) => b.minutes - a.minutes).slice(0, 3);
  const shortestFilms = [...timed].sort((a, b) => a.minutes - b.minutes).slice(0, 3);

  let vfCount = 0;
  let voCount = 0;
  const roomCounts = {};
  const seatCounts = {};
  const genreCounts = {};
  const dayCounts = [0, 0, 0, 0, 0, 0, 0];
  const timeCounts = { Matin: 0, 'Après-midi': 0, Soirée: 0, Nuit: 0 };

  yearFilms.forEach((f) => {
    const lang = String(f.langue || 'VF').toUpperCase().trim();
    if (lang === 'VF' || lang === 'FRA' || lang === 'VFQ') vfCount += 1;
    else voCount += 1;

    const salle = String(f.salle || '').trim();
    if (salle && salle !== '?' && !salle.toUpperCase().includes('NON RENSEIGN')) {
      roomCounts[salle] = (roomCounts[salle] || 0) + 1;
    }

    const siege = String(f.siege || '').trim().toUpperCase();
    if (siege && siege !== '?' && !siege.includes('NON RENSEIGN')) {
      seatCounts[siege] = (seatCounts[siege] || 0) + 1;
    }

    if (f.genre) {
      String(f.genre)
        .split(',')
        .map((g) => g.trim())
        .filter(Boolean)
        .forEach((g) => {
          genreCounts[g] = (genreCounts[g] || 0) + 1;
        });
    }

    if (f.date) {
      const [d, m, y] = String(f.date).split('/');
      const dt = new Date(Number(y), Number(m) - 1, Number(d));
      if (!Number.isNaN(dt.getTime())) dayCounts[dt.getDay()] += 1;
    }

    if (f.heure) {
      const h = parseInt(String(f.heure).split(':')[0], 10);
      if (!Number.isNaN(h)) {
        if (h < 12) timeCounts.Matin += 1;
        else if (h < 18) timeCounts['Après-midi'] += 1;
        else if (h < 22) timeCounts.Soirée += 1;
        else timeCounts.Nuit += 1;
      }
    }
  });

  const totalLang = vfCount + voCount;
  const voPct = totalLang > 0 ? Math.round((voCount / totalLang) * 100) : 0;

  const topRoomEntry = Object.entries(roomCounts).sort((a, b) => b[1] - a[1])[0] || null;
  const favSeatEntry = Object.entries(seatCounts).sort((a, b) => b[1] - a[1])[0] || null;

  const dayNames = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const maxDayVal = Math.max(...dayCounts);
  const favDay = maxDayVal > 0 ? dayNames[dayCounts.indexOf(maxDayVal)] : '--';
  const maxTimeVal = Math.max(...Object.values(timeCounts));
  const favTime = maxTimeVal > 0
    ? Object.keys(timeCounts).reduce((a, b) => (timeCounts[a] > timeCounts[b] ? a : b))
    : '--';

  const topGenres = Object.entries(genreCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const ratingDistribution = [1, 2, 3, 4, 5].map((rating) => ({
    rating,
    count: notes.filter((n) => Math.round(n * 2) / 2 >= rating - 0.25 && Math.round(n * 2) / 2 < rating + 0.25).length,
  }));

  const coupsDeCoeurCount = yearFilms.filter((f) => {
    const ok = f.coupDeCoeur === true || f.coupDeCoeur === 'OUI' || f.coupDeCoeur === 1;
    const n = parseFloat(String(f.note ?? f.rating ?? '0').replace(',', '.'));
    return ok || n >= 4.5;
  }).length;

  const capucinesCount = yearFilms.filter((f) => f.capucine === true || f.capucine === 1 || String(f.capucine) === '1').length;

  const totalFilms = yearFilms.length;
  return {
    total: totalFilms,
    totalFilms,
    average,
    rated: notes.length,
    top: notes.filter((n) => n >= 4).length,
    down: notes.filter((n) => n <= 2).length,
    totalMinutes,
    avgDuration,
    voPct,
    coupsDeCoeurCount,
    capucinesCount,
    longestFilms,
    shortestFilms,
    topRoom: topRoomEntry ? topRoomEntry[0] : '—',
    roomSharePct: topRoomEntry && totalFilms > 0 ? Math.round((topRoomEntry[1] / totalFilms) * 100) : null,
    favoriteSeat: favSeatEntry ? favSeatEntry[0] : '—',
    seatSharePct: favSeatEntry && totalFilms > 0 ? Math.round((favSeatEntry[1] / totalFilms) * 100) : null,
    favDay,
    favTime,
    topGenres,
    ratingDistribution,
    year,
  };
}

export default function YearlyRankingTool({ historyData = [], onBack }) {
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
    const computed = computeYearStatsForTool(year, films);
    const { slides, stats } = buildStatsCarouselData(year, historyData, {
      capucinesTotal: computed.capucinesTotal,
    });
    return {
      slides,
      stats: { ...stats, ...computed },
      valid: films.length > 0,
    };
  }, [year, films, historyData]);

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

  function pickFirst(obj, keys) {
  if (!obj || typeof obj !== 'object') return undefined;
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null && String(obj[k]).trim() !== '') {
      return obj[k];
    }
  }
  return undefined;
}

function parseDurationMinutesRobust(raw) {
  if (raw == null) return null;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return Math.round(raw);
  const str = String(raw).toLowerCase().replace(/\s/g, '');
  if (str.includes('h')) {
    const [hPart, mPart] = str.split('h');
    const mins = (parseInt(hPart, 10) || 0) * 60 + (parseInt(mPart, 10) || 0);
    return mins > 0 ? mins : null;
  }
  const match = str.match(/(\d+)/);
  if (match) {
    const num = parseInt(match[1], 10);
    return Number.isFinite(num) && num > 0 ? num : null;
  }
  return null;
}

function isVoFilm(film) {
  const voFlag = pickFirst(film, ['vo', 'isVO', 'enVO', 'versionOriginale']);
  if (voFlag === true || voFlag === 1 || String(voFlag).toUpperCase() === 'VO' || String(voFlag).toUpperCase() === 'OUI') {
    return true;
  }
  const lang = String(pickFirst(film, ['langue', 'language', 'lang', 'version']) || '').toUpperCase().trim();
  if (!lang) return false;
  if (lang.includes('VO')) return true;
  if (['VF', 'FRA', 'FR', 'VFQ', 'VFF'].includes(lang)) return false;
  return true;
}

function isCapucineFilm(film) {
  const val = pickFirst(film, ['capucine', 'capucines', 'isCapucine', 'selectionCapucines']);
  return val === true || val === 1 || String(val).toUpperCase() === '1' || String(val).toUpperCase() === 'OUI' || String(val).toUpperCase() === 'TRUE';
}

function extractHour(film) {
  const rawTime = pickFirst(film, ['heure', 'horaire', 'time', 'seanceHeure']);
  if (rawTime != null) {
    const match = String(rawTime).match(/(\d{1,2})\s*[:h]/i);
    if (match) return parseInt(match[1], 10);
  }
  return null;
}

function extractDateParts(film) {
  const rawDate = String(pickFirst(film, ['date', 'dateSeance', 'jour']) || '').trim();
  const fr = rawDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (fr) return { day: Number(fr[1]), month: Number(fr[2]), year: Number(fr[3]) };
  const iso = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return { day: Number(iso[3]), month: Number(iso[2]), year: Number(iso[1]) };
  return null;
}

  return (
    <div className={`td-studio td-${list}`}>
      <header className="td-header">
        <button type="button" className="td-icon" onClick={onBack} aria-label="Retour au Studio">
          <ChevronLeft size={22} />
        </button>
        <h1>MON ANNÉE CINÉ</h1>
        <select
          aria-label="Année"
          value={year}
          onChange={(e) => {
            setChosenYear(Number(e.target.value));
            setEditorIndex(null);
          }}
        >
          {(years.length ? years : [year]).map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
      </header>

      <main className="td-main">
        <p className="td-subtitle">{films.length} films uniques vus en {year}</p>

        <div className="td-tabs" role="group" aria-label="Type de carrousel">
          <button type="button" className={list === 'top' ? 'active' : ''} aria-pressed={list === 'top'} onClick={() => setList('top')}>
            TOP
          </button>
          <button type="button" className={list === 'down' ? 'active' : ''} aria-pressed={list === 'down'} onClick={() => setList('down')}>
            DOWN
          </button>
          <button type="button" className={list === 'stats' ? 'active' : ''} aria-pressed={list === 'stats'} onClick={() => setList('stats')}>
            STATS
          </button>
        </div>

        <p className="td-hint">
          {list === 'top'
            ? 'Tes films notés 4/5 ou plus'
            : list === 'down'
              ? 'Tes films notés 2/5 ou moins'
              : 'Bilan chiffré, habitudes, Capucines, durées & genres'}
        </p>

        {!isStatsMode && saveFailed && <p className="td-error" role="alert">Sauvegarde impossible sur cet appareil.</p>}
        {!isStatsMode && eligibilityErrors && (
          <p className="td-error" role="alert">
            Certains films du brouillon ne respectent plus les critères ou sont introuvables. Remplace-les avant l'export.
          </p>
        )}

        {isStatsMode ? (
          <div className="td-stats-summary">
            <div className="td-row">
              <span className="td-row-info">
                <strong>{statsData.stats.totalFilms} films vus</strong>
                <small>
                  Moyenne {statsData.stats.average ? `${statsData.stats.average.toFixed(1).replace('.', ',')}/5` : '—'} • {statsData.stats.voPct}% VO • {statsData.stats.capucinesCount} Capucines
                </small>
              </span>
            </div>
            {statsData.stats.longestFilms[0] && (
              <div className="td-row">
                <span className="td-row-info">
                  <strong>Plus long : {statsData.stats.longestFilms[0].titre}</strong>
                  <small>{Math.floor(statsData.stats.longestFilms[0].minutes / 60)}h{String(statsData.stats.longestFilms[0].minutes % 60).padStart(2, '0')}</small>
                </span>
              </div>
            )}
            {statsData.stats.shortestFilms[0] && (
              <div className="td-row">
                <span className="td-row-info">
                  <strong>Plus court : {statsData.stats.shortestFilms[0].titre}</strong>
                  <small>{Math.floor(statsData.stats.shortestFilms[0].minutes / 60)}h{String(statsData.stats.shortestFilms[0].minutes % 60).padStart(2, '0')}</small>
                </span>
              </div>
            )}
          </div>
        ) : (
          <>
            <ol className="td-list">
              {slots.map((slot, i) => {
                const film = findFilm(films, slot);
                const rank = rankOf(i, rankingList, films.length);
                return (
                  <li
                    key={`${filmKey(film)}:${i}`}
                    className="td-row"
                    draggable
                    onDragStart={(e) => {
                      setDragIndex(i);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragIndex !== null) move(dragIndex, i);
                      setDragIndex(null);
                    }}
                    onDragEnd={() => setDragIndex(null)}
                  >
                    <button type="button" className="td-row-main" onClick={() => setEditorIndex(i)} aria-label={`Modifier le film au rang ${rank}`}>
                      <span className="td-rank">{rank}</span>
                      {film?.affiche ? (
                        <img className="td-row-poster" src={getPosterUrl(film.affiche)} alt="" />
                      ) : (
                        <div className="td-poster-missing td-row-poster" aria-hidden="true" />
                      )}
                      <span className="td-row-info">
                        <strong>{film?.titre || 'Film introuvable'}</strong>
                        <small>{film?.rating == null ? 'Sans note' : `${String(film.rating).replace('.', ',')}/5`}</small>
                      </span>
                      {slot.comment && <MessageCircle size={17} className="td-comment-mark" aria-label="Avec commentaire" />}
                    </button>
                    <span className="td-drag" aria-label="Glisser pour déplacer">
                      <GripVertical size={20} />
                    </span>
                  </li>
                );
              })}
            </ol>

            {canAdd && (
              <button type="button" className="td-add" onClick={() => setPickerIndex(slots.length)}>
                <Plus size={19} /> Ajouter un film <span>#{rankOf(slots.length, rankingList, films.length)}</span>
              </button>
            )}
          </>
        )}

        {!films.length && <p className="td-empty">Aucun film dans l'historique pour cette année.</p>}

        <label className="td-field td-cta">
          Question finale (facultative)
          <textarea rows={2} maxLength={90} value={draft.cta} onChange={(e) => update({ cta: e.target.value })} />
          <span className="td-count">{draft.cta.length}/90</span>
        </label>

        {!isStatsMode && (
          <button type="button" className="td-reset" onClick={reset}>
            Réinitialiser ce classement
          </button>
        )}
      </main>

      <footer className="td-bottom">
        <button
          type="button"
          className="td-primary"
          disabled={!activePlan.valid}
          onClick={() => setPreview(true)}
        >
          {isStatsMode
            ? films.length
              ? `Voir mon carrousel stats (${films.length} films)`
              : 'Aucun film cette année'
            : slots.length < 2
              ? 'Choisis au moins 2 films'
              : eligibilityErrors
                ? 'Vérifie les films sélectionnés'
                : `Voir mon carrousel (${slots.length} films)`}
        </button>
      </footer>

      {!isStatsMode && pickerIndex !== null && (
        <FilmPicker
          films={films}
          list={rankingList}
          rank={rankOf(pickerIndex, rankingList, films.length)}
          usedBy={usedBy}
          onPick={pick}
          onClose={() => setPickerIndex(null)}
        />
      )}

      {!isStatsMode && editorIndex !== null && slots[editorIndex] && (
        <FilmEditor
          film={findFilm(films, slots[editorIndex])}
          slot={slots[editorIndex]}
          rank={rankOf(editorIndex, rankingList, films.length)}
          index={editorIndex}
          length={slots.length}
          onClose={() => setEditorIndex(null)}
          onComment={(comment) => update({ slots: slots.map((slot, i) => (i === editorIndex ? { ...slot, comment } : slot)) })}
          onRemove={() => remove(editorIndex)}
          onMove={move}
          onChangeFilm={() => {
            setPickerIndex(editorIndex);
            setEditorIndex(null);
          }}
        />
      )}

      {preview && (
        <RankingPreview
          plan={activePlan}
          list={list}
          year={year}
          cta={draft.cta}
          stats={isStatsMode ? statsData.stats : undefined}
          onClose={() => setPreview(false)}
        />
      )}
    </div>
  );
}