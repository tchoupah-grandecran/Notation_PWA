import { useState, useEffect, useRef, useMemo } from 'react';
import { X, ChevronDown } from 'lucide-react';
import { SmartPoster } from '../components/SmartPoster';
import { DataStateNotice } from '../components/DataStateNotice';
import { ModalShell } from '../components/ModalShell';
import {
  normalizeRatingScale,
  normalizeSession,
  parseCinemaDate,
  selectSessionsForPeriod,
  summarizeSessions,
} from '../statsEngine';
import { ProfilCine } from '../components/ProfilCine';
import { RawStatsView } from '../components/RawStatsView';

// ─────────────────────────────────────────────
// TMDB POSTER FETCH (fallback by title)
// ─────────────────────────────────────────────
const TMDB_API_KEY = '';
const tmdbPosterCache = {};

export async function fetchTMDBPosterByTitle(titre) {
  if (!titre) return null;
  if (tmdbPosterCache[titre] !== undefined) return tmdbPosterCache[titre];
  try {
    const query = encodeURIComponent(titre);
    const res = await fetch(
      `https://api.themoviedb.org/3/search/movie?api_key=${TMDB_API_KEY}&query=${query}&language=fr-FR&page=1`
    );
    if (!res.ok) throw new Error('TMDB error');
    const data = await res.json();
    const first = data?.results?.[0];
    const path = first?.poster_path
      ? `https://image.tmdb.org/t/p/w500${first.poster_path}`
      : null;
    tmdbPosterCache[titre] = path;
    return path;
  } catch {
    tmdbPosterCache[titre] = null;
    return null;
  }
}

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────
const formatCount = (value) => new Intl.NumberFormat('fr-FR').format(value || 0);

const formatAvgDuration = (totalMins) => {
  if (!Number.isFinite(totalMins)) return '—';
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${h}h${String(m).padStart(2, '0')}`;
};

const formatTotalTime = (totalMinutes) => {
  const totalHours = Math.floor(totalMinutes / 60);
  const totalDays = totalMinutes / (60 * 24);
  const totalWeeks = totalDays / 7;
  const totalMonths = totalDays / 30.44;

  if (totalHours < 73) {
    return { value: totalHours, unit: totalHours === 1 ? 'heure' : 'heures' };
  } else if (totalDays < 8) {
    const d = Math.round(totalDays * 10) / 10;
    const dDisplay = Number.isInteger(d) ? d : d.toFixed(1).replace('.', ',');
    return { value: dDisplay, unit: d <= 1 ? 'jour' : 'jours' };
  } else if (totalWeeks < 6) {
    const w = Math.round(totalWeeks * 10) / 10;
    const wDisplay = Number.isInteger(w) ? w : w.toFixed(1).replace('.', ',');
    return { value: wDisplay, unit: w <= 1 ? 'semaine' : 'semaines' };
  } else {
    const mo = Math.round(totalMonths * 10) / 10;
    const moDisplay = Number.isInteger(mo) ? mo : mo.toFixed(1).replace('.', ',');
    return { value: moDisplay, unit: mo <= 1 ? 'mois' : 'mois' };
  }
};

const monthNames = [
  'Janvier','Février','Mars','Avril','Mai','Juin',
  'Juillet','Août','Septembre','Octobre','Novembre','Décembre',
];

const formatPeriodLabel = (view, value) => {
  if (view === 'year') {
    const currentYear = String(new Date().getFullYear());
    return String(value) === currentYear ? String(value) + ' (en cours)' : value;
  }
  if (view === 'month') {
    const [y, m] = value.split('-');
    const label = monthNames[parseInt(m, 10) - 1] + ' ' + y;
    const currentMonth = String(new Date().getFullYear()) + '-' + String(new Date().getMonth() + 1).padStart(2, '0');
    return value === currentMonth ? label + ' (en cours)' : label;
  }
  return 'Bilan Global';
};

const toIsoPricingDate = (value) => {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return String(value);
  const match = String(value).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return match ? `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}` : '';
};

const getPricingEvents = (pricing, type) => {
  const amountKeys = type === 'ticket' ? ['ticketPrice', 'ticket'] : ['monthlySub', 'sub'];
  const events = [];
  (Array.isArray(pricing?.priceHistory) ? pricing.priceHistory : []).forEach((entry) => {
    if (entry.type) {
      if (entry.type !== type) return;
      const effectiveFrom = toIsoPricingDate(entry.effectiveFrom);
      const amount = Number(entry.amount);
      if (effectiveFrom && Number.isFinite(amount) && amount > 0) {
        events.push({
          effectiveFrom,
          amount,
          approximate: Boolean(entry.approximate) || (!entry.baseline && entry.precision !== 'day'),
          baseline: Boolean(entry.baseline),
        });
      }
      return;
    }

    // Compatibilité avec les instantanés mensuels précédemment enregistrés.
    const period = String(entry.period || '');
    const amount = Number(String(entry[type === 'ticket' ? 'ticketPrice' : 'monthlySub'] ?? '').replace(',', '.'));
    if (/^\d{4}-\d{2}$/.test(period) && Number.isFinite(amount) && amount > 0) {
      events.push({ effectiveFrom: `${period}-01`, amount, approximate: true });
    }
  });
  Object.entries(pricing || {}).forEach(([year, values]) => {
    if (!/^\d{4}$/.test(year) || !values || typeof values !== 'object') return;
    const rawAmount = amountKeys.map((key) => values[key]).find((value) => value !== undefined);
    const amount = Number(String(rawAmount ?? '').replace(',', '.'));
    if (Number.isFinite(amount) && amount > 0) events.push({ effectiveFrom: `${year}-01-01`, amount, approximate: true });
  });
  return events.sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom) || Number(b.approximate) - Number(a.approximate));
};

const getPricingRateForDate = (pricing, type, dateValue) => {
  const date = toIsoPricingDate(dateValue);
  if (!date) return null;
  const year = date.slice(0, 4);
  const applicableEvents = getPricingEvents(pricing, type).filter((event) => event.effectiveFrom <= date);
  if (applicableEvents.length) return applicableEvents[applicableEvents.length - 1].amount;

  const yearly = pricing?.[year];
  const yearKeys = type === 'ticket' ? ['ticketPrice', 'ticket'] : ['monthlySub', 'sub'];
  const yearValue = yearKeys.map((key) => yearly?.[key]).find((value) => value !== undefined);
  if (yearValue !== undefined) return Number.parseFloat(String(yearValue).replace(',', '.')) || 0;

  const defaults = type === 'ticket'
    ? [pricing?.default?.ticketPrice, pricing?.default?.ticket, pricing?.ticketPrice]
    : [pricing?.default?.monthlySub, pricing?.default?.sub, pricing?.monthlySub];
  const value = defaults.find((item) => item !== undefined && item !== '');
  return value === undefined ? (type === 'ticket' ? 15.60 : 23.90) : Number.parseFloat(String(value).replace(',', '.')) || 0;
};

const getSubscriptionCostForMonths = (pricing, year, monthCount) => {
  const firstPreciseChange = getPricingEvents(pricing, 'subscription').find((event) => !event.approximate && !event.baseline);
  const billingDay = firstPreciseChange ? Number(firstPreciseChange.effectiveFrom.slice(-2)) : 1;
  let total = 0;
  const months = Array.isArray(monthCount)
    ? monthCount
    : Array.from({ length: Number(monthCount) || 0 }, (_, index) => index + 1);
  for (const month of months) {
    const lastDay = new Date(Number(year), month, 0).getDate();
    const chargeDate = `${year}-${String(month).padStart(2, '0')}-${String(Math.min(billingDay, lastDay)).padStart(2, '0')}`;
    total += getPricingRateForDate(pricing, 'subscription', chargeDate);
  }
  return total;
};

const computeMetrics = (periodView, periodValue, historyData, pricing, ratingScale = 5) => {
  const scale = normalizeRatingScale(ratingScale);
  const now = new Date();
  const currentYear = String(now.getFullYear());
  const currentMonthIndex = now.getMonth();
  const sourceRows = Array.isArray(historyData) ? historyData : [];
  const availableYears = [...new Set(sourceRows.map((film) => parseCinemaDate(film?.date)?.year).filter(Boolean))]
    .map(String)
    .sort((a, b) => b.localeCompare(a));
  const dashData = [...selectSessionsForPeriod(sourceRows, periodView, periodValue)]
    .sort((a, b) => (parseCinemaDate(a?.date)?.iso || '').localeCompare(parseCinemaDate(b?.date)?.iso || ''));
  const summary = summarizeSessions(dashData, scale);
  const totalFilms = summary.sessionCount;
  const uniqueFilmCount = summary.uniqueFilmCount;
  const notes = summary.sessions.filter((film) => film.rating !== null).map((film) => film.rating);
  const avgNote = summary.averageRating;
  const durations = summary.sessions.filter((film) => film.durationMinutes !== null).map((film) => film.durationMinutes);
  const totalMinutes = summary.totalMinutes;
  const avgDuration = summary.averageDurationMinutes;
  const { vfCount, voCount, languageCount: totalLang, voPercent: voPct } = summary;
  const vfPct = totalLang > 0 ? Math.round((vfCount / totalLang) * 100) : null;
  const coupsDeCoeurCount = summary.favoriteSessionCount;

  const totalStandardValue = dashData.reduce(
    (acc, film) => acc + (getPricingRateForDate(pricing, 'ticket', film.date) || 0),
    0
  );

  // L'abonnement commence au mois de la plus ancienne séance
  const firstDate = sourceRows
    .map((film) => parseCinemaDate(film?.date))
    .filter(Boolean)
    .reduce((oldest, date) => (!oldest || date.iso < oldest.iso ? date : oldest), null);

  const getMonthsToCharge = (year) => {
    const y = Number(year);
    if (!firstDate || y < Number(firstDate.year) || y > now.getFullYear()) return [];
    const start = y === Number(firstDate.year) ? Number(firstDate.month) : 1;
    const end = y === now.getFullYear() ? currentMonthIndex + 1 : 12;
    return Array.from({ length: Math.max(0, end - start + 1) }, (_, index) => start + index);
  };

  let totalSubCost = 0;
  if (periodView === 'month') {
    const [year, month] = String(periodValue).split('-').map(Number);
    totalSubCost = getSubscriptionCostForMonths(pricing, String(year), [month]);
  } else if (periodView === 'year') {
    totalSubCost = getSubscriptionCostForMonths(pricing, String(periodValue), getMonthsToCharge(periodValue));
  } else if (firstDate) {
    for (let year = Number(firstDate.year); year <= now.getFullYear(); year += 1) {
      totalSubCost += getSubscriptionCostForMonths(pricing, String(year), getMonthsToCharge(year));
    }
  }

  const savings = totalStandardValue - totalSubCost;
  const costPerFilm = totalFilms > 0 ? totalSubCost / totalFilms : 0;

  /* ── distribution des notes ── */
  const ratingDistribution = summary.ratingDistribution;

  /* ── films pour les affiches ── */
  /* ── évolution (courbe) ── */
  let evolution = [];

  if (periodView === 'year') {
    evolution = Array.from({ length: 12 }, (_, index) => {
      const month = String(index + 1).padStart(2, '0');
      const monthFilms = selectSessionsForPeriod(sourceRows, 'month', `${periodValue}-${month}`);
      const monthSummary = summarizeSessions(monthFilms, scale);

      return {
        label: monthNames[index].slice(0, 3),
        value: monthFilms.length,
        note: monthSummary.averageRating ?? 0,
      };
    });
  } else {
    evolution = dashData.map((film) => ({
      label: film.date?.slice(0, 5) || '',
      value: 1,
      note: parseFloat(String(film.note || '').replace(',', '.')) || 0,
    }));
  }

  // ─────────────────────────────────────
  // ÉVOLUTION TEMPORELLE (barres / filmsByMonth)
  // ─────────────────────────────────────
  const filmsByMonth = [];

  if (periodView === 'year') {
    for (let month = 1; month <= 12; month++) {
      const monthKey = `${periodValue}-${String(month).padStart(2, '0')}`;
      const monthFilms = selectSessionsForPeriod(sourceRows, 'month', `${periodValue}-${String(month).padStart(2, '0')}`);
      const monthSummary = summarizeSessions(monthFilms, scale);

      filmsByMonth.push({
        key: monthKey,
        label: monthNames[month - 1].slice(0, 3),
        count: monthFilms.length,
        avgNote: monthSummary.averageRating ?? 0,
      });
    }
  } else if (periodView === 'month') {
    const monthFilms = [...dashData].sort((a, b) => (parseCinemaDate(a.date)?.day || 0) - (parseCinemaDate(b.date)?.day || 0));

    monthFilms.forEach((film) => {
      const day = parseCinemaDate(film.date)?.day;
      filmsByMonth.push({
        key: `${periodValue}-${String(day).padStart(2, '0')}`,
        label: String(day),
        count: 1,
        avgNote: summarizeSessions([film], scale).averageRating ?? 0,
      });
    });
  } else {
    availableYears.slice().reverse().forEach((year) => {
      const yearFilms = selectSessionsForPeriod(sourceRows, 'year', year);
      const yearSummary = summarizeSessions(yearFilms, scale);

      filmsByMonth.push({
        key: year,
        label: year,
        count: yearFilms.length,
        avgNote: yearSummary.averageRating ?? 0,
      });
    });
  }

  // ─────────────────────────────────────
  // TIMELINE DES FILMS
  // ─────────────────────────────────────
  const timeline = dashData.map((film, index) => ({
    ...film,
    normalized: normalizeSession(film, index, scale),
    parsedNote: normalizeSession(film, index, scale).rating ?? 0,
    parsedDuration: normalizeSession(film, index, scale).durationMinutes,
  }));
  timeline.sort((a, b) => (a.normalized.date?.iso || '').localeCompare(b.normalized.date?.iso || ''));
  const films = [...dashData].filter((film) => film.affiche || film.titre).reverse();

  return {
    sessionCount: totalFilms,
    uniqueFilmCount,
    rewatchedFilmCount: summary.rewatchedFilmCount,
    rewatchSessionCount: summary.rewatchSessionCount,
    totalFilms,
    avgNote,
    ratedSessionCount: summary.ratedSessionCount,
    totalMinutes,
    durationCount: summary.durationCount,
    avgDuration,
    languageCount: totalLang,
    voPct,
    vfPct,
    voCount,
    vfCount,
    coupsDeCoeurCount,
    roomCount: summary.roomCount,
    roomCoverage: summary.roomCoverage,
    seatCount: summary.seatCount,
    seatCoverage: summary.seatCoverage,
    topRoom: summary.topRoom,
    favoriteSeat: summary.favoriteSeat,
    dayCounts: summary.dayCounts,
    timeCounts: summary.timeCounts,
    genreCounts: summary.genreCounts,
    totalStandardValue,
    totalSubCost,
    savings,
    costPerFilm,
    ratingDistribution,
    evolution,
    films,
    filmsByMonth,
    timeline,
    label: formatPeriodLabel(periodView, periodValue),
    summary,
  };
};

// ─────────────────────────────────────────────
// CAPUCINES HELPERS
// ─────────────────────────────────────────────
// ─────────────────────────────────────────────
// ICONS
// ─────────────────────────────────────────────
const ChubbyHeart = ({ className, style }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} style={style}>
    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
  </svg>
);

// ─────────────────────────────────────────────
// ANIMATED BAR
// ─────────────────────────────────────────────
function AnimatedBar({ pct, isAccent, height = 10 }) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setWidth(pct), 80);
    return () => clearTimeout(t);
  }, [pct]);
  return (
    <div
      className="rounded-full overflow-hidden"
      style={{ height, backgroundColor: 'color-mix(in srgb, var(--theme-text) 10%, transparent)', width: '100%' }}
    >
      <div
        style={{
          height: '100%',
          width: `${width}%`,
          backgroundColor: isAccent ? 'var(--theme-accent)' : 'color-mix(in srgb, var(--theme-text) 55%, transparent)',
          transition: 'width 500ms ease-out',
          borderRadius: 'inherit',
        }}
      />
    </div>
  );
}

// ─────────────────────────────────────────────
// COMPARE SELECTOR SHEET
// ─────────────────────────────────────────────
function CompareSelector({ dashView, dashValue, availableYears, availableMonthsRaw, onConfirm, onClose }) {
  const isGlobal = dashView === 'all';
  const [periodType, setPeriodType] = useState(dashView === 'month' ? 'month' : 'year');
  const [selectedValues, setSelectedValues] = useState([]);
  const availablePeriods = periodType === 'year'
    ? availableYears.map((value) => ({ value, label: formatPeriodLabel('year', value) }))
    : availableMonthsRaw.map((value) => ({ value, label: formatPeriodLabel('month', value) }));
  const requiredSelections = isGlobal ? 2 : 1;
  const referenceLabel = formatPeriodLabel(dashView, dashValue);
  const periods = availablePeriods.filter(({ value }) => isGlobal || periodType !== dashView || value !== dashValue);
  const togglePeriod = (value) => setSelectedValues((current) => (
    current.includes(value)
      ? current.filter((item) => item !== value)
      : current.length < requiredSelections
        ? [...current, value]
        : current
  ));
  const confirm = () => {
    if (selectedValues.length !== requiredSelections) return;
    const values = isGlobal ? selectedValues : [dashValue, selectedValues[0]];
    onConfirm(values.map((value) => ({ view: periodType, value })));
  };

  return (
    <ModalShell onClose={onClose} labelledBy="compare-selector-title" zIndex={200} safeArea scrollable={false} panelClassName="max-w-lg max-h-[82dvh] flex flex-col">
        <div className="w-10 h-1 bg-[var(--theme-text)] opacity-15 rounded-full self-center mt-4 mb-4" />
        <div className="px-6 pb-4">
          <h2 id="compare-selector-title" className="font-galinoy italic text-[var(--theme-text)] text-[26px] leading-none">Préparer le duel</h2>
          <p className="font-outfit text-[var(--theme-text)] opacity-60 text-[13px] mt-2">
            {isGlobal ? 'Choisis deux périodes de même durée.' : 'Choisis une période de même durée à mettre en regard.'}
          </p>
        </div>

        {isGlobal ? (
          <div className="px-6 pb-4">
            <div className="inline-flex border-b border-[var(--theme-border)]" role="tablist" aria-label="Type de période">
              {[['year', 'Années'], ['month', 'Mois']].map(([value, label]) => (
                <button key={value} type="button" role="tab" aria-selected={periodType === value} onClick={() => { setPeriodType(value); setSelectedValues([]); }} className="px-4 py-2.5 font-outfit text-[14px] border-b-2 -mb-px" style={{ borderColor: periodType === value ? 'var(--theme-accent)' : 'transparent', color: periodType === value ? 'var(--theme-text)' : 'color-mix(in srgb, var(--theme-text) 50%, transparent)' }}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-6 mb-4 px-4 py-3 border-l-2" style={{ borderColor: 'var(--compare-coral)' }}>
            <p className="font-outfit text-[11px] opacity-50">Période de référence</p>
            <p className="font-outfit font-semibold text-[15px] mt-0.5">{referenceLabel}</p>
          </div>
        )}

        {periods.length < requiredSelections ? (
          <p className="px-6 pb-8 font-outfit text-[14px] opacity-55">
            {isGlobal
              ? 'Il faut au moins deux périodes de même durée pour lancer un duel.'
              : 'Aucune autre période disponible pour ce type de comparaison.'}
          </p>
        ) : (
          <>
            <div className="overflow-y-auto scrollbar-hide px-6 pb-3 flex-1">
              <div className="divide-y border-y" style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 55%, transparent)' }}>
                {periods.map(({ value, label }) => {
                  const active = selectedValues.includes(value);
                  return (
                    <button key={value} type="button" aria-pressed={active} onClick={() => togglePeriod(value)} className="w-full min-h-12 flex items-center justify-between gap-4 py-3 text-left">
                      <span className="font-outfit text-[15px]" style={{ opacity: active ? 1 : .72 }}>{label}</span>
                      <span aria-hidden="true" className="w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0" style={{ borderColor: active ? 'var(--theme-accent)' : 'color-mix(in srgb, var(--theme-text) 28%, transparent)', backgroundColor: active ? 'var(--theme-accent)' : 'transparent', color: 'var(--theme-bg)' }}>
                        {active ? '✓' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="px-6 pt-3 pb-5">
              <button type="button" onClick={confirm} disabled={selectedValues.length !== requiredSelections} className="w-full min-h-12 px-5 font-outfit text-[14px] font-semibold transition-colors" style={{ backgroundColor: selectedValues.length === requiredSelections ? 'var(--theme-accent)' : 'color-mix(in srgb, var(--theme-text) 9%, transparent)', color: selectedValues.length === requiredSelections ? 'var(--theme-bg)' : 'color-mix(in srgb, var(--theme-text) 38%, transparent)' }}>
                {selectedValues.length === requiredSelections ? 'Lancer le duel' : isGlobal ? 'Choisis deux périodes' : 'Choisis la période comparée'}
              </button>
            </div>
          </>
        )}
    </ModalShell>
  );
}

function CompareView({ allMetrics, onClose, setSelectedFilm, ratingScale = 5 }) {
  const first = allMetrics[0];
  const second = allMetrics[1];
  if (!first || !second) return null;

  const periodColors = ['var(--compare-coral)', 'var(--compare-blue)'];
  const periods = [first, second];
  const formatNumber = (value) => new Intl.NumberFormat('fr-FR').format(value || 0);
  const formatRating = (value) => Number.isFinite(value) ? value.toFixed(1).replace('.', ',') + ' / ' + ratingScale : '—';
  const formatDuration = (value) => Number.isFinite(value) ? Math.floor(value / 60) + ' h ' + String(value % 60).padStart(2, '0') : '—';
  const genreRows = [...new Set([...first.summary.genreCounts.slice(0, 5).map((item) => item.name), ...second.summary.genreCounts.slice(0, 5).map((item) => item.name)])]
    .map((name) => ({ name, first: first.summary.genreCounts.find((item) => item.name === name)?.count || 0, second: second.summary.genreCounts.find((item) => item.name === name)?.count || 0 }))
    .sort((a, b) => b.first + b.second - a.first - a.second).slice(0, 5);
  const maxGenre = Math.max(...genreRows.flatMap((row) => [row.first, row.second]), 1);
  const collectTimeline = (metric) => {
    const byLabel = new Map();
    metric.filmsByMonth.forEach((item) => byLabel.set(item.label, (byLabel.get(item.label) || 0) + item.count));
    return byLabel;
  };
  const timelineA = collectTimeline(first);
  const timelineB = collectTimeline(second);
  const timelineRows = [...new Set([...timelineA.keys(), ...timelineB.keys()])].map((label) => ({ label, first: timelineA.get(label) || 0, second: timelineB.get(label) || 0 }));
  const maxTimeline = Math.max(...timelineRows.flatMap((row) => [row.first, row.second]), 1);
  const favoritesFor = (metric) => metric.summary.uniqueFilms.filter((film) => film.anyFavorite).sort((a, b) => (b.highestRating ?? -1) - (a.highestRating ?? -1)).slice(0, 4);
  const featuredFilmFor = (metric) => favoritesFor(metric)[0]
    || [...metric.summary.uniqueFilms]
      .filter((film) => film.highestRating !== null)
      .sort((a, b) => (b.highestRating ?? -1) - (a.highestRating ?? -1))[0]
    || [...metric.summary.uniqueFilms]
      .sort((a, b) => (b.latestSession?.date?.iso || '').localeCompare(a.latestSession?.date?.iso || ''))[0]
    || null;

  const PairedStat = ({ label, values, details = [] }) => (
    <div className="border-t py-4" style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 55%, transparent)' }}>
      <p className="font-outfit text-[12px] opacity-55 mb-3">{label}</p>
      <div className="grid grid-cols-2">
        {values.map((value, index) => (
          <div key={index} className={index === 0 ? 'pr-3' : 'pl-3 border-l'} style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 55%, transparent)' }}>
            <p className="font-galinoy italic leading-none text-[clamp(25px,7vw,42px)]" style={{ color: periodColors[index] }}>{value}</p>
            {details[index] && <p className="font-outfit text-[11px] leading-snug opacity-55 mt-2">{details[index]}</p>}
          </div>
        ))}
      </div>
    </div>
  );

  const PeriodPosters = ({ metric }) => {
    const featured = featuredFilmFor(metric);
    const films = favoritesFor(metric).filter((film) => film.key !== featured?.key).slice(0, 2);
    return (
      <div className="min-w-0">
        <p className="font-outfit text-[11px] opacity-55 mb-3">{films.length ? 'Autres coups de cœur · ' : 'Coups de cœur · '}{metric.summary.favoriteUniqueFilmCount}</p>
        {films.length ? (
          <div className="grid grid-cols-2 gap-2">
            {films.map((film) => (
              <button key={film.key} type="button" onClick={() => setSelectedFilm?.(film.latestRatedSession || film.latestSession)} className="min-w-0 text-left" aria-label={'Ouvrir la fiche de ' + film.title}>
                <div className="aspect-[2/3] overflow-hidden bg-[var(--theme-surface)]">
                  <SmartPoster afficheInitiale={film.poster} titre={film.title} objectFit="contain" className="w-full h-full object-contain" />
                </div>
                <span className="block font-outfit text-[10px] leading-tight mt-1.5 line-clamp-2">{film.title}</span>
              </button>
            ))}
          </div>
        ) : <p className="font-outfit text-[12px] opacity-45">Aucun coup de cœur enregistré.</p>}
      </div>
    );
  };

  return (
    <div className="ticket-posters fixed inset-0 z-[300] flex flex-col bg-[var(--theme-bg)] text-[var(--theme-text)]" role="dialog" aria-modal="true" aria-labelledby="period-duel-title">
      <header className="flex-shrink-0 px-4 sm:px-7 pt-[calc(env(safe-area-inset-top)+.25rem)] pb-1 border-b" style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 55%, transparent)' }}>
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={onClose} className="min-h-10 px-2 font-outfit text-[13px] font-medium" aria-label="Retour au Bilan">‹ <span className="ml-1">Bilan</span></button>
          <h1 id="period-duel-title" className="font-galinoy italic text-[25px] leading-none">Le comparatif</h1>
          <span className="w-[54px]" aria-hidden="true" />
        </div>
        <div className="grid grid-cols-2 mt-1">
          {periods.map((metric, index) => (
            <div key={metric.label} className={index === 0 ? 'pr-3' : 'pl-3 border-l'} style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 55%, transparent)' }}>
              <span className="inline-block w-2 h-2 rounded-full mr-1.5 align-middle" style={{ backgroundColor: periodColors[index] }} />
              <span className="font-outfit text-[13px] font-semibold">{metric.label}</span>
              <p className="font-outfit text-[10px] opacity-45 mt-1">{index === 0 ? 'Référence' : 'Période comparée'}</p>
            </div>
          ))}
        </div>
      </header>

      <main className="flex-1 overflow-y-auto scrollbar-hide">
        <section className="px-4 sm:px-7 pt-5 pb-4 border-b" style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 45%, transparent)' }}>
          <p className="font-outfit text-[12px] opacity-55 mb-4">Un film repère dans chaque période</p>
          <div className="grid grid-cols-2 gap-3">
            {periods.map((metric, index) => {
              const film = featuredFilmFor(metric);
              return (
                <div key={metric.label} className={index === 0 ? 'pr-1' : 'pl-1 border-l'} style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 45%, transparent)' }}>
                  {film ? (
                    <button type="button" onClick={() => setSelectedFilm?.(film.latestRatedSession || film.latestSession)} className="block w-full text-left" aria-label={'Ouvrir la fiche de ' + film.title}>
                      <div className="aspect-[2/3] overflow-hidden bg-[var(--theme-surface)]">
                        <SmartPoster afficheInitiale={film.poster} titre={film.title} objectFit="contain" className="w-full h-full object-contain" />
                      </div>
                      <p className="font-outfit text-[10px] mt-2" style={{ color: periodColors[index] }}>{film.anyFavorite ? 'Coup de cœur' : film.highestRating !== null ? 'Film le mieux noté' : 'Séance récente'}</p>
                      <h2 className="font-galinoy italic text-[19px] leading-tight mt-1 line-clamp-2">{film.title}</h2>
                      {film.highestRating !== null && <p className="font-outfit text-[11px] opacity-50 mt-1">{film.highestRating.toString().replace('.', ',')} / {ratingScale}</p>}
                    </button>
                  ) : <p className="font-outfit text-[12px] opacity-45">Aucune affiche disponible.</p>}
                </div>
              );
            })}
          </div>
        </section>

        <section className="px-4 sm:px-7 pt-6 pb-3">
          <p className="font-outfit text-[12px] opacity-55 mb-2">Le face-à-face</p>
          <PairedStat label="Séances" values={periods.map((metric) => formatNumber(metric.sessionCount))} details={periods.map((metric) => formatNumber(metric.uniqueFilmCount) + ' films uniques')} />
          <PairedStat label="Revisionnages" values={periods.map((metric) => formatCount(metric.rewatchSessionCount))} details={periods.map((metric) => formatNumber(metric.rewatchedFilmCount) + ' films revus')} />
        </section>

        <section className="px-4 sm:px-7 py-7 border-y" style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 45%, transparent)', backgroundColor: 'color-mix(in srgb, var(--theme-text) 2%, transparent)' }}>
          <div className="flex items-baseline justify-between gap-3 mb-4">
            <h2 className="font-galinoy italic text-[25px] leading-none">Les films qui restent</h2>
            <span className="font-outfit text-[10px] opacity-45">Notes</span>
          </div>
          <PairedStat label="Note moyenne des séances notées" values={periods.map((metric) => formatRating(metric.avgNote))} details={periods.map((metric) => formatNumber(metric.ratedSessionCount) + ' séances notées')} />
          <div className="grid grid-cols-2 mt-5">
            {periods.map((metric, index) => <div key={metric.label} className={index === 0 ? 'pr-3' : 'pl-3 border-l'} style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 55%, transparent)' }}><PeriodPosters metric={metric} /></div>)}
          </div>
        </section>

        <section className="px-4 sm:px-7 py-7">
          <h2 className="font-galinoy italic text-[25px] leading-none mb-2">Le programme</h2>
          <p className="font-outfit text-[11px] opacity-55 mb-5">Les barres sont comparées sur une même échelle.</p>
          <div className="mb-7">
            <div className="flex justify-between font-outfit text-[11px] mb-3"><span>Langues de séance</span><span className="opacity-45">VO · VF</span></div>
            {periods.map((metric, index) => {
              const known = metric.languageCount;
              const voPct = metric.voPct ?? 0;
              const vfPct = metric.vfPct ?? 0;
              return (
                <div key={metric.label} className="mb-4">
                  <div className="flex justify-between items-baseline gap-2 font-outfit text-[11px] mb-1.5"><span className="truncate" style={{ color: periodColors[index] }}>{metric.label}</span><span className="opacity-50">{known} / {metric.sessionCount} renseignées</span></div>
                  <div className="flex h-2 overflow-hidden bg-[var(--theme-border)]/30" aria-label={metric.label + ' : ' + voPct + '% de VO'}><div style={{ width: voPct + '%', backgroundColor: periodColors[index] }} /><div style={{ width: vfPct + '%', backgroundColor: 'color-mix(in srgb, var(--theme-text) 24%, transparent)' }} /></div>
                  <div className="font-outfit text-[10px] opacity-45 mt-1">{voPct}% VO · {vfPct}% VF</div>
                </div>
              );
            })}
          </div>
          <div>
            <div className="flex justify-between font-outfit text-[11px] mb-3"><span>Genres les plus vus</span><span className="opacity-45">Nombre de séances</span></div>
            <div className="space-y-3">
              {genreRows.length ? genreRows.map((row) => (
                <div key={row.name}>
                  <div className="flex justify-between font-outfit text-[11px] mb-1"><span>{row.name}</span><span className="opacity-45">{row.first} · {row.second}</span></div>
                  <div className="grid grid-cols-2 gap-1">{[row.first, row.second].map((count, index) => <div key={index} className="h-1.5 bg-[var(--theme-border)]/30"><div style={{ width: (count / maxGenre) * 100 + '%', height: '100%', backgroundColor: periodColors[index] }} /></div>)}</div>
                </div>
              )) : <p className="font-outfit text-[12px] opacity-45">Aucun genre renseigné sur ces périodes.</p>}
            </div>
            <p className="font-outfit text-[10px] opacity-45 mt-3">Un film peut compter dans plusieurs genres.</p>
          </div>
        </section>

        <section className="px-4 sm:px-7 py-7 border-y" style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 45%, transparent)', backgroundColor: 'color-mix(in srgb, var(--theme-text) 2%, transparent)' }}>
          <h2 className="font-galinoy italic text-[25px] leading-none mb-5">Le rythme</h2>
          <PairedStat label="Durée moyenne" values={periods.map((metric) => formatDuration(metric.avgDuration))} details={periods.map((metric) => formatNumber(metric.durationCount) + ' durées renseignées')} />
          <div className="mt-5">
            <div className="flex items-center justify-between gap-3 mb-3"><p className="font-outfit text-[12px]">Séances dans la période</p><div className="flex gap-3 font-outfit text-[10px] opacity-55">{periods.map((metric, index) => <span key={metric.label}><i className="inline-block w-2 h-2 mr-1" style={{ backgroundColor: periodColors[index] }} />{metric.label}</span>)}</div></div>
            <div className="grid gap-[2px] items-end h-28" style={{ gridTemplateColumns: 'repeat(' + Math.max(timelineRows.length, 1) + ', minmax(0, 1fr))' }}>
              {timelineRows.map((row, index) => {
                const showLabel = timelineRows.length <= 12 || index % 5 === 0 || index === timelineRows.length - 1;
                return <div key={row.label + '-' + index} className="h-full flex flex-col justify-end items-center min-w-0"><div className="w-full flex items-end justify-center gap-[1px] flex-1"><div className="w-1/2 max-w-3" style={{ height: Math.max(row.first ? 3 : 0, (row.first / maxTimeline) * 88) + 'px', backgroundColor: periodColors[0] }} /><div className="w-1/2 max-w-3" style={{ height: Math.max(row.second ? 3 : 0, (row.second / maxTimeline) * 88) + 'px', backgroundColor: periodColors[1] }} /></div><span className="h-3 mt-1 font-outfit text-[8px] opacity-45 truncate max-w-full">{showLabel ? row.label : ''}</span></div>;
              })}
            </div>
          </div>
        </section>

        <div className="px-4 sm:px-7 pt-2 pb-[calc(env(safe-area-inset-bottom)+2rem)]">
          <button type="button" onClick={onClose} className="min-h-11 px-4 font-outfit text-[13px] font-semibold border-t w-full text-left" style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 55%, transparent)' }}>← Retour au Bilan</button>
        </div>
      </main>
    </div>
  );
}

// ─────────────────────────────────────────────
// HELPER — distribution générique (salle / siège / genre…)
// ─────────────────────────────────────────────
function computeDistribution(films, field, splitComma = false) {
  const summary = summarizeSessions(films);
  const rows = field === 'salle'
    ? summary.roomCounts
    : field === 'siege'
      ? summary.seatCounts
      : splitComma
        ? summary.genreCounts
        : [];
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  return rows.map(({ name, count }) => ({ name, count, pct: total ? Math.round((count / total) * 100) : 0 }));
}

function PosterExamples({ label, films = [], onSelectFilm }) {
  if (!films.length) return null;
  return (
    <div className="min-w-0">
      <p className="font-outfit text-[12px] font-medium mb-3">{label}</p>
      <div className="flex items-start gap-2 overflow-x-auto scrollbar-hide pb-1">
        {films.map((film) => (
          <button
            key={film.key}
            type="button"
            onClick={() => onSelectFilm?.(film.latestRatedSession || film.latestSession)}
            className="w-[30%] min-w-[100px] max-w-[150px] flex-shrink-0 self-start text-left"
            aria-label={'Ouvrir la fiche de ' + film.title}
          >
            <div className="aspect-[2/3] overflow-hidden rounded-md bg-[var(--theme-surface)]">
              <SmartPoster afficheInitiale={film.poster} titre={film.title} objectFit="contain" className="w-full h-full object-contain" />
            </div>
            <span className="block font-outfit text-[11px] leading-tight mt-2 line-clamp-2">{film.title}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function seededFilmHash(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function Dashboard({
  historyData,
  pricing,
  ratingScale = 5,
  historyStatus = 'idle',
  historyError = '',
  isLoadingHistory = false,
  onRetryHistory,
  isScanning = false,
  scanError = '',
  onRetryScan,
  userName,
  userAvatar,
  setSelectedFilm,
  setActiveTab,
  scrollY = 0,
  onHeaderRight,
}) {
  const [dashView, setDashView] = useState('all');
  const [dashValue, setDashValue] = useState('');
  const [showFilter, setShowFilter] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const [compareSelections, setCompareSelections] = useState([]);
  const [showDetails, setShowDetails] = useState(false);
  const [favoriteShuffleSeed] = useState(() => Math.random().toString(36).slice(2));

  const now = new Date();
  const currentYear = String(now.getFullYear());
  const currentMonthIndex = now.getMonth();
  const sourceRows = Array.isArray(historyData) ? historyData : [];
  const validDatedRows = sourceRows.filter((film) => parseCinemaDate(film?.date));
  const availableYears = [...new Set(validDatedRows.map((film) => String(parseCinemaDate(film.date).year)))].sort((a, b) => b.localeCompare(a));
  const availableMonthsRaw = [...new Set(validDatedRows.map((film) => {
    const date = parseCinemaDate(film.date);
    return `${date.year}-${String(date.month).padStart(2, '0')}`;
  }))].sort((a, b) => b.localeCompare(a));

  const activeMonth = dashValue || (dashView === 'month' ? availableMonthsRaw[0] : '');
  const activeYear = dashValue || (dashView === 'year' ? availableYears[0] : '');
  const activePeriodValue = dashView === 'year' ? activeYear : activeMonth;
  const metric = computeMetrics(dashView, activePeriodValue, sourceRows, pricing, ratingScale);
  const summary = metric.summary;
  const totalFilms = metric.sessionCount;
  const uniqueFilmCount = metric.uniqueFilmCount;
  const scale = normalizeRatingScale(ratingScale);
  const notes = summary.sessions.filter((film) => film.rating !== null).map((film) => film.rating);
  const avgNote = metric.avgNote;
  const avgDuration = metric.avgDuration;
  const dayCounts = summary.dayCounts.map(({ count }) => count);
  const timeCounts = summary.timeCounts;
  const dayNames = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const favDayIndex = dayCounts.indexOf(Math.max(...dayCounts));
  const favDay = Math.max(...dayCounts) > 0 ? dayNames[favDayIndex] : '--';
  const favTime = Math.max(...Object.values(timeCounts)) > 0
    ? Object.keys(timeCounts).reduce((a, b) => (timeCounts[a] > timeCounts[b] ? a : b))
    : '--';

  const allFavoriteFilms = summary.uniqueFilms.filter((film) => film.anyFavorite);
  const favoriteFilmEntries = (dashView === 'all'
    ? [...allFavoriteFilms].sort((a, b) => seededFilmHash(favoriteShuffleSeed + a.key) - seededFilmHash(favoriteShuffleSeed + b.key))
    : [...allFavoriteFilms].sort((a, b) => (b.highestRating ?? -1) - (a.highestRating ?? -1)))
    .slice(0, 4);
  const bestRatedFilmEntries = [...summary.uniqueFilms]
    .filter((film) => film.highestRating !== null)
    .sort((a, b) => (b.highestRating ?? -1) - (a.highestRating ?? -1))
    .slice(0, 4);
  const recentFilmEntries = [...summary.uniqueFilms]
    .sort((a, b) => (b.latestSession?.date?.iso || '').localeCompare(a.latestSession?.date?.iso || ''))
    .slice(0, 4);
  const featuredFilmEntries = favoriteFilmEntries.length
    ? favoriteFilmEntries
    : bestRatedFilmEntries.length
      ? bestRatedFilmEntries
      : recentFilmEntries;
  const leadFilm = featuredFilmEntries[0] || null;
  const leadFilmLabel = leadFilm?.anyFavorite
    ? 'Un film de cœur'
    : leadFilm?.highestRating !== null && leadFilm?.highestRating !== undefined
      ? 'La note la plus haute'
      : 'Dernière séance';
  const supportingFilmEntries = featuredFilmEntries.filter((film) => film.key !== leadFilm?.key).slice(0, 3);
  const topGenres = summary.genreCounts.slice(0, 3);
  const uniqueFilmByKey = new Map(summary.uniqueFilms.map((film) => [film.key, film]));
  const selectPosterExamples = (matches, limit = 3) => {
    const seen = new Set();
    const selected = [];
    [...metric.timeline].reverse().forEach((session) => {
      const normalized = session.normalized;
      const film = uniqueFilmByKey.get(normalized.movieKey);
      if (!film || seen.has(film.key) || !matches(normalized) || !film.poster) return;
      seen.add(film.key);
      selected.push(film);
    });
    return selected.slice(0, limit);
  };
  const topGenreName = topGenres[0]?.name;
  const genreFilmExamples = topGenreName
    ? selectPosterExamples((film) => film.genres.includes(topGenreName))
    : [];
  const genreSelections = topGenres.map((genre) => ({
    ...genre,
    films: selectPosterExamples((film) => film.genres.includes(genre.name), 3),
  }));
  const voFilmExamples = selectPosterExamples((film) => film.language === 'vo');
  const featuredKeys = new Set(featuredFilmEntries.map((film) => film.key));
  const shuffleRank = (film) => seededFilmHash('hero' + favoriteShuffleSeed + film.key);
  const introFilmEntries = summary.uniqueFilms
    .filter((film) => film.poster)
    .sort((a, b) =>
      // 1. films absents de « Les films qui restent »
      Number(featuredKeys.has(a.key)) - Number(featuredKeys.has(b.key))
      // 2. coups de cœur en priorité
      || Number(Boolean(b.anyFavorite)) - Number(Boolean(a.anyFavorite))
      // 3. variété d'une visite à l'autre
      || shuffleRank(a) - shuffleRank(b))
    .slice(0, 3);
  const rhythmFilmSession = [...summary.sessions].reverse().find((session) => {
    const timeMatch = /^(\d{1,2}):(\d{2})/.exec(String(session.heure || '').trim());
    if (!session.date || !timeMatch || session.date.weekday !== favDayIndex) return false;
    const hour = Number(timeMatch[1]);
    const bucket = hour < 12 ? 'Matin' : hour < 18 ? 'Après-midi' : hour < 22 ? 'Soirée' : 'Nuit';
    return bucket === favTime && session.genres.includes(topGenreName);
  }) || [...summary.sessions].reverse().find((session) => {
    const timeMatch = /^(\d{1,2}):(\d{2})/.exec(String(session.heure || '').trim());
    if (!session.date || !timeMatch || session.date.weekday !== favDayIndex) return false;
    const hour = Number(timeMatch[1]);
    return (hour < 12 ? 'Matin' : hour < 18 ? 'Après-midi' : hour < 22 ? 'Soirée' : 'Nuit') === favTime;
  });
  const rhythmFilm = uniqueFilmByKey.get(rhythmFilmSession?.movieKey) || genreFilmExamples[0] || leadFilm;
  const favoriteGenreLower = String(topGenreName || '').toLocaleLowerCase('fr-FR');
  const feminineGenreNames = new Set(['animation', 'aventure', 'action', 'comédie', 'romance', 'science-fiction', 'horreur']);
  const genreWithArticle = favoriteGenreLower
    ? (/^[aeiouh]/.test(favoriteGenreLower)
      ? `l’${favoriteGenreLower}`
      : feminineGenreNames.has(favoriteGenreLower) ? `la ${favoriteGenreLower}` : `le ${favoriteGenreLower}`)
    : 'le cinéma';
  const timePhrase = { Matin: 'matin', 'Après-midi': 'après-midi', Soirée: 'soir', Nuit: 'la nuit' }[favTime] || '';
  const rhythmNarrative = favDay !== '--'
    ? favTime === 'Nuit'
      ? `La nuit du ${favDay}, tu reviens souvent vers ${genreWithArticle}.`
      : `Le ${favDay}${timePhrase ? ' ' + timePhrase : ''}, tu reviens souvent vers ${genreWithArticle}.`
    : `Tu reviens souvent vers ${genreWithArticle}.`;

  const datedDates = validDatedRows.map((film) => parseCinemaDate(film.date)).filter(Boolean);
  const firstSeen = datedDates.length
    ? new Date(`${datedDates.reduce((earliest, date) => date.iso < earliest ? date.iso : earliest, datedDates[0].iso)}T12:00:00`)
    : null;
  const allPeriodMonths = firstSeen
    ? Math.max(1, (now.getFullYear() - firstSeen.getFullYear()) * 12 + now.getMonth() - firstSeen.getMonth() + 1)
    : 0;
  const periodMonths = dashView === 'month'
    ? 1
    : dashView === 'year'
      ? (activeYear === currentYear ? currentMonthIndex + 1 : 12)
      : allPeriodMonths;
  const monthlyAvg = periodMonths > 0 ? ((dashView === 'all' ? summary.datedSessionCount : totalFilms) / periodMonths).toFixed(1).replace('.', ',') : null;
  const periodLabel = metric.label;
  const formatLabel = (val, view) => {
    if (!val) return '';
    if (view === 'year') return val;
    const [yy, mm] = val.split('-');
    return `${monthNames[parseInt(mm, 10) - 1]} ${yy}`;
  };

  const handleCompareClick = () => setCompareMode('selector');

  const buildAllMetrics = () => compareSelections.map(({ view, value }) =>
    computeMetrics(view, value, historyData, pricing, scale)
  );

const PLURAL_GENRE_EXCEPTIONS = {
  'action': "films d'action",
  'animation': "films d'animation",
  'aventure': "films d'aventure",
  'biopic': 'biopics',
  'cinéma': 'films sur le cinéma',
  'comédie': 'comédies',
  'comédie noire': 'comédies noires',
  'crime': 'films criminels',
  'documentaire': 'documentaires',
  'drame': 'drames',
  'familial': 'films familiaux',
  'fantastique': 'films fantastiques',
  'histoire': 'films historiques',
  'historique': 'films historiques',
  'musical': 'films musicaux',
  'musique': 'films musicaux',
  'mystère': 'films de mystère',
  'policier': 'policiers',
  'romance': 'romances',
  'satire': 'satires',
  'science fiction': 'films de science-fiction',
  'science-fiction': 'films de science-fiction',
  'société': 'films de société',
  'thriller': 'thrillers',
};

const pluralizeGenre = (name = '') => {
  const trimmed = name.trim();
  if (!trimmed) return 'films';
  const lower = trimmed.toLowerCase();
  if (PLURAL_GENRE_EXCEPTIONS[lower]) {
    return PLURAL_GENRE_EXCEPTIONS[lower];
  }
  return lower
    .split(/\s+/)
    .map((word, index) => {
      if (index > 0 && ['de', 'du', 'des', 'la', 'le', 'les', 'd’', "d'"].includes(word)) {
        return word;
      }
      if (/(s|x|z)$/i.test(word)) return word;
      return `${word}s`;
    })
    .join(' ');
};

// ── Push filter button to AppHeader right slot ─────────────────────────────
  useEffect(() => {
    if (!onHeaderRight) return;
    const isFiltered = dashView !== 'all';
    onHeaderRight(
      <button
        type="button"
        onClick={() => setShowFilter(true)}
        aria-label={`Choisir la période du Bilan, période actuelle : ${periodLabel}`}
        title={`Période : ${periodLabel}`}
        className="relative h-[34px] w-[34px] rounded-full flex items-center justify-center border transition-all active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
        style={{
          borderColor: isFiltered ? 'transparent' : 'var(--theme-border)',
          backgroundColor: isFiltered
            ? 'var(--theme-action-bg)'
            : 'color-mix(in srgb, var(--theme-surface) 80%, transparent)',
          color: isFiltered ? 'var(--theme-action-ink)' : 'var(--theme-text)',
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <line x1="4" y1="6" x2="20" y2="6" />
          <line x1="8" y1="12" x2="16" y2="12" />
          <line x1="11" y1="18" x2="13" y2="18" />
        </svg>
      </button>
    );
  }, [dashView, periodLabel, onHeaderRight]);

const timelineCurrentYear = String(new Date().getFullYear());
  const activeYearFromMonth = dashView === 'month' && dashValue ? dashValue.slice(0, 4) : '';
  const selectedYear =
    dashView === 'year' ? dashValue : activeYearFromMonth || '';

  const [expandedYears, setExpandedYears] = useState(() => {
    const initial = new Set();
    if (availableYears.includes(timelineCurrentYear)) initial.add(timelineCurrentYear);
    else if (availableYears[0]) initial.add(availableYears[0]);
    if (selectedYear) initial.add(selectedYear);
    return initial;
  });

  // On ne ré-ouvre automatiquement que si l'utilisateur change de période sélectionnée,
  // jamais sur un simple clic de repli manuel.
  const prevSelectedYearRef = useRef(selectedYear);
  useEffect(() => {
    if (selectedYear && selectedYear !== prevSelectedYearRef.current) {
      setExpandedYears((prev) => (prev.has(selectedYear) ? prev : new Set([...prev, selectedYear])));
    }
    prevSelectedYearRef.current = selectedYear;
  }, [selectedYear]);

  const { yearCounts, monthCounts } = useMemo(() => {
    const yCounts = {};
    const mCounts = {};
    for (const item of historyData || []) {
      const date = parseCinemaDate(item?.date);
      if (!date) continue;
      const y = String(date.year);
      const ym = `${y}-${String(date.month).padStart(2, '0')}`;
      mCounts[ym] = (mCounts[ym] || 0) + 1;
      yCounts[y] = (yCounts[y] || 0) + 1;
    }
    return { yearCounts: yCounts, monthCounts: mCounts };
  }, [historyData]);

    if (!historyData.length) {
    const historyKind = isLoadingHistory || historyStatus === 'loading'
      ? 'loading'
      : historyStatus === 'error'
        ? 'error'
        : historyStatus === 'success'
          ? 'empty'
          : 'loading';
    const historyTitle = historyKind === 'loading'
      ? 'Chargement de ton journal'
      : historyKind === 'error'
        ? 'Ton journal est indisponible'
        : 'Ton histoire cinéma commence ici';
    const historyMessage = historyKind === 'error'
      ? historyError || 'Impossible de charger les séances enregistrées.'
      : historyKind === 'empty'
        ? 'Les statistiques et les affiches apparaîtront dès que tes premières séances seront enregistrées.'
        : 'Les séances enregistrées et leurs statistiques apparaîtront ici.';

    return (
      <main className="min-h-[70dvh] bg-[var(--theme-bg)] pt-[calc(var(--header-page-offset,calc(var(--header-total-height,96px)-44px))+1.5rem)] pb-12">
        <div className="mx-auto max-w-xl space-y-3">
          <DataStateNotice
            kind={historyKind}
            title={historyTitle}
            message={historyMessage}
            actionLabel={historyKind === 'error' ? 'Réessayer' : undefined}
            onAction={historyKind === 'error' ? onRetryHistory : undefined}
          />
          {(isScanning || scanError) && (
            <DataStateNotice
              compact
              kind={scanError ? 'error' : 'loading'}
              title={scanError ? 'Lecture des séances impossible' : 'Recherche des séances en cours'}
              message={scanError || 'Je vérifie les confirmations de séance dans Gmail.'}
              actionLabel={scanError ? 'Réessayer' : undefined}
              onAction={scanError ? onRetryScan : undefined}
            />
          )}
        </div>
      </main>
    );
  }

return (
  <>
    <div className="ticket-posters bg-[var(--theme-bg)] text-[var(--theme-text)] pb-12 relative w-full overflow-x-clip">
      {historyStatus === 'error' && (
        <div className="pt-[calc(var(--header-page-offset,calc(var(--header-total-height,96px)-44px))+0.75rem)]">
          <DataStateNotice compact kind="error" title="Journal partiellement indisponible" message={historyError} actionLabel="Réessayer" onAction={onRetryHistory} />
        </div>
      )}
      {scanError && (
        <div className={historyStatus === 'error' ? 'pt-3' : 'pt-[calc(var(--header-page-offset,calc(var(--header-total-height,96px)-44px))+0.75rem)]'}>
          <DataStateNotice compact kind="error" title="Lecture des séances impossible" message={scanError} actionLabel="Réessayer" onAction={onRetryScan} />
        </div>
      )}

{/* ================================================================
          FILTER DRAWER (Timeline : éditorial, accordéon libre)
      ================================================================ */}
      {showFilter && (
        <ModalShell
          onClose={() => setShowFilter(false)}
          labelledBy="dashboard-period-title"
          panelClassName="max-w-lg max-h-[82dvh] flex flex-col overflow-hidden p-0 pb-[env(safe-area-inset-bottom,0px)]"
        >
          <div className="shrink-0">
            <div className="flex justify-center pt-3 pb-1">
              <div className="h-[3.5px] w-9 rounded-full bg-[var(--theme-text)] opacity-15" />
            </div>

            <div className="flex items-end justify-between px-6 pb-5 pt-2">
              <div>
                <p className="font-outfit text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--theme-text-secondary)]">
                  Explorer ton historique
                </p>
                <h3
                  id="dashboard-period-title"
                  className="mt-1 font-galinoy text-3xl italic leading-none text-[var(--theme-text)]"
                >
                  Timeline
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setShowFilter(false)}
                aria-label="Fermer la timeline"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--theme-text-secondary)] transition hover:bg-[color-mix(in_srgb,var(--theme-text)_8%,transparent)] hover:text-[var(--theme-text)] active:scale-95"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-8">
            {/* Bilan global */}
            <button
              type="button"
              aria-pressed={dashView === 'all'}
              onClick={() => {
                setDashView('all');
                setDashValue('');
                setShowFilter(false);
              }}
              className="group flex w-full items-baseline justify-between py-3.5 text-left transition active:opacity-75"
            >
              <span
                className={`font-outfit text-[16px] transition-colors ${
                  dashView === 'all'
                    ? 'font-semibold text-[var(--theme-accent)]'
                    : 'font-medium text-[var(--theme-text)] group-hover:text-[var(--theme-accent)]'
                }`}
              >
                Bilan global
              </span>
              <span className="font-outfit text-[12px] tabular-nums text-[var(--theme-text-secondary)]">
                {historyData.length} séance{historyData.length === 1 ? '' : 's'}
              </span>
            </button>

            {/* Années en Outfit */}
            <div className="divide-y divide-[var(--theme-border)]/45 border-t border-[var(--theme-border)]/45">
              {availableYears.map((year) => {
                const months = availableMonthsRaw.filter((m) => m.startsWith(year));
                const isExpanded = expandedYears.has(year);
                const isYearSelected = dashView === 'year' && dashValue === year;
                const isBranchActive = isYearSelected || activeYearFromMonth === year;
                const yCount = yearCounts[year];

                return (
                  <div key={year} className="py-1">
                    <div className="flex items-center">
                      <button
                        type="button"
                        aria-pressed={isYearSelected}
                        onClick={() => {
                          setDashView('year');
                          setDashValue(year);
                          setShowFilter(false);
                        }}
                        className="group flex min-h-12 flex-1 items-baseline justify-between py-2.5 pr-3 text-left transition active:opacity-75"
                      >
                        <span className="flex items-baseline gap-2">
                          <span
                            className={`font-outfit text-[17px] tracking-tight transition-colors ${
                              isYearSelected
                                ? 'font-semibold text-[var(--theme-accent)]'
                                : isBranchActive
                                  ? 'font-semibold text-[var(--theme-text)]'
                                  : 'font-medium text-[var(--theme-text)]/85 group-hover:text-[var(--theme-text)]'
                            }`}
                          >
                            {year}
                          </span>
                          {year === currentYear && (
                            <span className="font-outfit text-[10px] uppercase tracking-wider text-[var(--theme-text-secondary)]">
                              en cours
                            </span>
                          )}
                        </span>
                        {typeof yCount === 'number' && (
                          <span className="font-outfit text-[11px] tabular-nums text-[var(--theme-text-secondary)]">
                            {yCount}
                          </span>
                        )}
                      </button>

                      {months.length > 0 && (
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          aria-label={
                            isExpanded
                              ? `Masquer les mois de ${year}`
                              : `Afficher les mois de ${year}`
                          }
                          onClick={() =>
                            setExpandedYears((prev) => {
                              const next = new Set(prev);
                              if (next.has(year)) next.delete(year);
                              else next.add(year);
                              return next;
                            })
                          }
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--theme-text-secondary)] transition hover:bg-[color-mix(in_srgb,var(--theme-text)_7%,transparent)] hover:text-[var(--theme-text)]"
                        >
                          <ChevronDown
                            size={16}
                            strokeWidth={1.75}
                            className={`transition-transform duration-200 ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                      )}
                    </div>

                    {isExpanded && months.length > 0 && (
                      <div className="grid grid-cols-3 gap-x-2 gap-y-1 pb-3 pt-1">
                        {months.map((m) => {
                          const isMonthSelected = dashView === 'month' && dashValue === m;
                          const mCount = monthCounts[m];
                          const fullLabel = formatLabel(m, 'month');
                          const label = fullLabel.replace(/\s+\d{4}$/, '');

                          return (
                            <button
                              key={m}
                              type="button"
                              title={fullLabel}
                              aria-pressed={isMonthSelected}
                              onClick={() => {
                                setDashView('month');
                                setDashValue(m);
                                setShowFilter(false);
                              }}
                              className={`flex min-h-9 items-baseline justify-between gap-1 rounded-full px-3 py-1.5 text-left font-outfit text-[13px] transition active:scale-[0.97] ${
                                isMonthSelected
                                  ? 'bg-[var(--theme-accent)] font-semibold text-[var(--theme-action-ink)]'
                                  : 'font-normal text-[var(--theme-text)]/80 hover:bg-[color-mix(in_srgb,var(--theme-text)_6%,transparent)] hover:text-[var(--theme-text)]'
                              }`}
                            >
                              <span className="truncate">{label}</span>
                              {typeof mCount === 'number' && (
                                <span
                                  className={`shrink-0 text-[10px] tabular-nums ${
                                    isMonthSelected
                                      ? 'opacity-80'
                                      : 'text-[var(--theme-text-secondary)] opacity-75'
                                  }`}
                                >
                                  {mCount}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </ModalShell>
      )}

      <main className="px-5 sm:px-8 pb-18">
        <section className="relative isolate -mx-5 flex min-h-[670px] flex-col justify-end overflow-visible px-5 pb-8 pt-[calc(var(--header-page-offset,calc(var(--header-total-height,96px)-44px))+1.25rem)] text-[var(--theme-text)] sm:-mx-8 sm:min-h-[800px] sm:px-8 sm:pb-10">
          <div className="absolute inset-0 -z-10 bg-[var(--theme-bg)]" />
          <div className="absolute inset-x-0 -z-10 mx-auto flex max-w-[670px] items-end justify-center overflow-visible px-3" style={{ top: 'calc(var(--header-page-offset, calc(var(--header-total-height, 96px) - 44px)) - 2.5rem + 24px)', height: '39%', paddingBottom: '4px' }}>
            {introFilmEntries.map((film, index) => (
  <button
    key={film.key}
    type="button"
    onClick={() => setSelectedFilm(film.latestRatedSession || film.latestSession)}
    aria-label={'Ouvrir la fiche de ' + film.title}
    className={`relative block flex-shrink-0 ${index === 1 ? 'poster-shadow-main w-[48vw] max-w-[300px]' : 'poster-shadow w-[32.4vw] max-w-[210px]'}`}
    style={{
      transform: index === 0 ? 'rotate(-6deg)' : index === 2 ? 'rotate(6deg)' : 'none',
      transformOrigin: 'bottom center',
      marginBottom: index === 1 ? 0 : '16px',
      marginLeft: index === 1 ? '-1.5rem' : 0,
      marginRight: index === 1 ? '-1.5rem' : 0,
      zIndex: index === 1 ? 2 : 1,
    }}
  >
    <div className="aspect-[2/3] w-full overflow-hidden rounded-md bg-[var(--theme-surface)]">
      <SmartPoster afficheInitiale={film.poster} titre={film.title} objectFit="contain" className="h-full w-full object-contain" />
    </div>
  </button>
))}
          </div>
          <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true" style={{ background: 'linear-gradient(180deg, transparent 0%, transparent 48%, color-mix(in srgb, var(--theme-bg) 86%, transparent) 76%, var(--theme-bg) 100%)' }} />
          <div className="mx-auto w-full max-w-[900px]">
            <p className="font-outfit text-[12px] text-[var(--theme-accent)]">Bilan</p>
            <h1 className="font-galinoy italic text-[clamp(42px,11vw,70px)] leading-[.86] mt-2">{dashView === 'all' ? 'Depuis le début' : periodLabel}</h1>
            <p className="font-outfit text-[14px] leading-relaxed mt-4 max-w-[460px] opacity-75">
              {dashView === 'all'
                ? 'Des films vus une fois, d’autres retrouvés. Ton histoire, racontée par les affiches et les moments qui reviennent.'
                : 'Les affiches, les séances et les histoires qui ont marqué cette période.'}
            </p>

            <div className="grid grid-cols-3 mt-6 border-y border-[var(--theme-border)]/50">
              {[
                [formatCount(totalFilms), 'séances'],
                [formatCount(uniqueFilmCount), 'films'],
                [formatCount(metric.rewatchSessionCount), 'retours en salle'],
              ].map(([value, label], index) => (
                <div key={label} className={index === 0 ? 'py-3 pr-2' : 'py-3 px-3 border-l border-[var(--theme-border)]/50'}>
                  <p className="font-galinoy italic text-[clamp(29px,7vw,44px)] leading-none" style={{ color: index === 0 ? 'var(--theme-accent)' : 'var(--theme-text)' }}>{value}</p>
                  <p className="font-outfit text-[10px] sm:text-[12px] mt-1.5 opacity-65">{label}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-2 mt-4">
              <button type="button" onClick={handleCompareClick} className="min-h-10 font-outfit text-[12px] font-semibold text-[var(--theme-accent)] underline decoration-[var(--theme-accent)]/45 underline-offset-4">
                Comparer deux périodes
              </button>
              <button type="button" onClick={() => setShowDetails(true)} className="min-h-10 font-outfit text-[12px] font-medium opacity-70 underline decoration-[var(--theme-border)] underline-offset-4">
                Ouvrir les données détaillées
              </button>
            </div>
          </div>
        </section>

        <section className="max-w-[900px] mx-auto mt-6 pt-6 border-t" style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 55%, transparent)' }}>
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <p className="font-outfit text-[12px] text-[var(--theme-accent)]">Les films qui restent</p>
          <h2 className="font-galinoy italic text-[32px] leading-none mt-1">{favoriteFilmEntries.length ? 'Ils ont laissé une trace' : 'Tu as aimé ces films'}</h2>
          <p className="font-outfit text-[12px] leading-relaxed opacity-55 mt-2">{favoriteFilmEntries.length ? 'Parmi les films qui ont compté, retrouves-en quelques uns ici. Cela vaut tous les classements du monde.' : 'Une petite traversée des films vus pendant cette période.'}</p>
            </div>
            <div className="text-right flex-shrink-0 px-3 py-2 border rounded-xl" style={{ borderColor: 'color-mix(in srgb, var(--theme-accent) 28%, var(--theme-border))', background: 'color-mix(in srgb, var(--theme-accent) 7%, transparent)' }}>
              <p className="font-galinoy italic text-[32px] leading-none" style={{ color: 'var(--theme-accent)' }}>{avgNote === null ? '—' : avgNote.toFixed(1).replace('.', ',')}</p>
              <p className="font-outfit text-[10px] opacity-55 mt-1">/{scale} · moyenne sur {notes.length} notes</p>
            </div>
          </div>

          {leadFilm ? (
            <>
              <button
                type="button"
                onClick={() => setSelectedFilm(leadFilm.latestRatedSession || leadFilm.latestSession)}
                className="grid grid-cols-2 w-full text-left overflow-hidden rounded-xl"
                style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 55%, transparent)' }}
                aria-label={'Ouvrir la fiche de ' + leadFilm.title}
              >
                <div className="aspect-[2/3] overflow-hidden rounded-xl bg-[var(--theme-surface)]">
                  <SmartPoster afficheInitiale={leadFilm.poster} titre={leadFilm.title} objectFit="contain" className="w-full h-full object-contain" />
                </div>
                <div className="flex flex-col justify-between p-3 sm:p-5 min-w-0">
                  <div>
                    <p className="font-outfit text-[11px] text-[var(--theme-accent)]">{leadFilm.anyFavorite ? 'Ce film a particulièrement retenu ton attention' : leadFilmLabel}</p>
                    <h3 className="font-galinoy italic text-[clamp(20px,5.5vw,36px)] leading-[.96] mt-2 line-clamp-4">{leadFilm.title}</h3>
                    <p className="font-outfit text-[11px] leading-snug opacity-55 mt-3">{(leadFilm.latestRatedSession?.genres || leadFilm.latestSession?.genres || []).slice(0, 2).join(' · ') || 'Film de la période'}</p>
                  </div>
                  <div className="mt-4">
                    <p className="font-galinoy italic text-[28px] sm:text-[34px] leading-none" style={{ color: 'var(--theme-accent)' }}>
                      {leadFilm.highestRating === null ? '—' : leadFilm.highestRating.toString().replace('.', ',') + ' / ' + scale}
                    </p>
                    <p className="font-outfit text-[11px] opacity-55 mt-2">{leadFilm.sessionCount > 1 ? 'Tu y es revenu ' + leadFilm.sessionCount + ' fois.' : 'Une seule séance, une impression durable.'}</p>
                  </div>
                </div>
              </button>

              {supportingFilmEntries.length > 0 && (
                <div className="mt-5">
                  <p className="font-outfit text-[12px] opacity-55 mb-3">{favoriteFilmEntries.length ? 'D’autres coups de cœur' : 'À voir aussi'}</p>
                  <div className="flex items-start gap-3 overflow-x-auto scrollbar-hide pb-1">
                    {supportingFilmEntries.map((film) => (
                      <button key={film.key} type="button" onClick={() => setSelectedFilm(film.latestRatedSession || film.latestSession)} className="w-[26vw] min-w-[82px] max-w-[130px] flex-shrink-0 self-start text-left" aria-label={'Ouvrir la fiche de ' + film.title}>
                        <div className="aspect-[2/3] overflow-hidden rounded-md bg-[var(--theme-surface)]">
                          <SmartPoster afficheInitiale={film.poster} titre={film.title} objectFit="contain" className="w-full h-full object-contain" />
                        </div>
                        <p className="font-outfit text-[10px] leading-tight mt-1.5 line-clamp-2">{film.title}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <p className="font-outfit text-[13px] leading-relaxed opacity-55">Aucune affiche n’est disponible pour cette période. Les notes de {notes.length} séance{notes.length === 1 ? '' : 's'} renseignée{notes.length === 1 ? '' : 's'} restent visibles ici.</p>
          )}

        </section>

<section className="max-w-[980px] mx-auto mt-14">
          <div className="border-t pt-7" style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 55%, transparent)' }}>
            <p className="font-outfit text-[12px] text-[var(--theme-accent)]">Le programme</p>
            <h2 className="font-galinoy italic text-[clamp(34px,8vw,52px)] leading-[.9] mt-2">Les genres qui donnent le ton</h2>
            <p className="font-outfit text-[13px] leading-relaxed opacity-60 mt-3 max-w-[540px]">Trois fils traversent ton journal. Le premier revient souvent ; les deux autres changent la couleur de la saison.</p>
          </div>

          {genreSelections.length ? (
            <div className="mt-7">
              {genreSelections[0] && <article className="grid grid-cols-[1fr_42%] sm:grid-cols-[1fr_38%] gap-4 sm:gap-8 items-center border-b pb-7" style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 45%, transparent)' }}>
                <div>
                  <p className="font-galinoy italic text-[clamp(42px,12vw,76px)] leading-[.78] text-[var(--theme-accent)]">01</p>
                  <h3 className="font-galinoy italic text-[clamp(30px,8vw,50px)] leading-[.9] mt-4">{genreSelections[0].name}</h3>
                  <p className="font-outfit text-[12px] opacity-60 mt-2">{genreSelections[0].count} occurrences dans ton journal</p>
                  <p className="font-outfit text-[13px] leading-relaxed opacity-65 mt-4">Le {genreSelections[0].name.toLowerCase()} s’est installé comme ton décor familier. {genreSelections[0].films.length ? 'Ces films en gardent quelques traces.' : ''}</p>
                </div>
                <div className="flex items-start justify-end gap-2 sm:gap-3">
                  {genreSelections[0].films.slice(0, 2).map((film, index) => <button key={film.key} type="button" onClick={() => setSelectedFilm(film.latestRatedSession || film.latestSession)} aria-label={'Ouvrir la fiche de ' + film.title} className={`relative block w-[46%] overflow-hidden rounded-md bg-[var(--theme-surface)] shadow-lg ${index === 0 ? 'mt-7' : ''}`} style={{ aspectRatio: '2 / 3' }}><SmartPoster afficheInitiale={film.poster} titre={film.title} objectFit="contain" className="h-full w-full object-contain" /></button>)}
                </div>
              </article>}

              {genreSelections.length > 1 && <div className="grid grid-cols-2 gap-4 sm:gap-7 mt-5">
                {genreSelections.slice(1).map((genre, index) => (
                  <article key={genre.name} className="min-w-0">
                    {genre.films[0] && (
                      <button
                        type="button"
                        onClick={() => setSelectedFilm(genre.films[0].latestRatedSession || genre.films[0].latestSession)}
                        aria-label={'Ouvrir la fiche de ' + genre.films[0].title}
                        className="block w-full overflow-hidden rounded-md bg-[var(--theme-surface)]"
                        style={{ aspectRatio: '2 / 3' }}
                      >
                        <SmartPoster afficheInitiale={genre.films[0].poster} titre={genre.films[0].title} objectFit="contain" className="h-full w-full object-contain" />
                      </button>
                    )}
                    <p className="font-galinoy italic text-[clamp(29px,7vw,42px)] leading-[.9] mt-3">{genre.name}</p>
                    <p className="font-outfit text-[11px] opacity-50 mt-1">0{index + 2} · {genre.count} occurrences</p>
{genre.films[0] && (
  <p className="font-outfit text-[11px] leading-relaxed opacity-60 mt-2">
    {genre.films.length > 1
      ? `${genre.films[0].title} a fait partie des ${pluralizeGenre(genre.name)} qui ont ponctué la période.`
      : `Parmi les ${pluralizeGenre(genre.name)}, tu as vu ${genre.films[0].title}.`}
  </p>
                    )}
                  </article>
                ))}
              </div>}
            </div>
          ) : <p className="font-outfit text-[13px] opacity-55 mt-6">Aucun genre n’est encore renseigné.</p>}

          <div className="mt-12 border-t pt-7" style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 55%, transparent)' }}>
            <div className="grid sm:grid-cols-[1fr_1.1fr] gap-6 sm:gap-10 items-start">
              <div>
                <p className="font-outfit text-[12px] text-[var(--theme-accent)]">La langue des films</p>
                <h3 className="font-galinoy italic text-[clamp(32px,8vw,48px)] leading-[.9] mt-2">Les voix originales</h3>
                {metric.languageCount ? <p className="font-outfit text-[13px] leading-relaxed opacity-65 mt-3">Sur {metric.languageCount} séances, {metric.voCount} t’ont fait entendre le film en langue originale.</p> : <p className="font-outfit text-[13px] opacity-55 mt-3">La langue n’est pas renseignée pour cette période.</p>}
                {metric.languageCount > 0 && <div className="flex items-baseline gap-5 mt-5"><div><span className="font-galinoy italic text-[clamp(38px,9vw,58px)] leading-none text-[var(--theme-accent)]">{metric.voPct}%</span><p className="font-outfit text-[11px] opacity-55 mt-1">VO · {metric.voCount}</p></div><div className="h-10 w-px bg-[var(--theme-border)]/60"/><div><span className="font-galinoy italic text-[clamp(28px,7vw,42px)] leading-none">{metric.vfPct}%</span><p className="font-outfit text-[11px] opacity-55 mt-1">VF · {metric.vfCount}</p></div></div>}
              </div>
              <div className="sm:pt-1">
                <PosterExamples label={voFilmExamples.length ? 'Quelques films entendus en VO' : 'La version originale dans ton journal'} films={voFilmExamples} onSelectFilm={setSelectedFilm} />
                {metric.languageCount > 0 && <p className="font-outfit text-[10px] opacity-45 mt-3">La répartition est calculée uniquement sur les séances dont la langue est renseignée.</p>}
              </div>
            </div>
          </div>
        </section>

        <section className="max-w-[980px] mx-auto mt-14">
          <div className="border-t pt-7" style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 55%, transparent)' }}>
            <p className="font-outfit text-[12px] text-[var(--theme-accent)]">Le rythme</p>
            <h2 className="font-outfit text-[clamp(23px,6vw,32px)] font-semibold tracking-tight leading-[1.05] mt-2">Le cinéma, à ton rythme</h2>
          </div>

          <article className="grid grid-cols-[1fr_34%] sm:grid-cols-[1fr_28%] gap-4 sm:gap-8 items-center mt-6">
            <div>
              <p className="font-outfit text-[11px] opacity-50">Le rendez-vous qui revient</p>
              <h3 className="font-galinoy italic text-[clamp(25px,6.2vw,40px)] leading-[.96] mt-2">{rhythmNarrative}</h3>
              {rhythmFilm && <button type="button" onClick={() => setSelectedFilm(rhythmFilm.latestRatedSession || rhythmFilm.latestSession)} className="mt-4 flex items-center gap-3 text-left" aria-label={'Ouvrir la fiche de ' + rhythmFilm.title}>
                <span className="h-px w-7 bg-[var(--theme-accent)]" />
                <span><span className="block font-galinoy italic text-[19px] leading-none">{rhythmFilm.title}</span></span>
              </button>}
            </div>
            {rhythmFilm?.poster && <button type="button" onClick={() => setSelectedFilm(rhythmFilm.latestRatedSession || rhythmFilm.latestSession)} aria-label={'Ouvrir la fiche de ' + rhythmFilm.title} className="block w-full overflow-hidden rounded-md bg-[var(--theme-surface)] shadow-[0_10px_28px_rgba(0,0,0,.14)]" style={{ aspectRatio: '2 / 3' }}><SmartPoster afficheInitiale={rhythmFilm.poster} titre={rhythmFilm.title} objectFit="contain" className="h-full w-full object-contain" /></button>}
          </article>

          <div className="grid grid-cols-3 gap-3 mt-7 border-y py-4" style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 45%, transparent)' }}>
            <div><p className="font-galinoy italic text-[clamp(25px,6vw,38px)] leading-none text-[var(--theme-accent)]">{monthlyAvg ?? '—'}</p><p className="font-outfit text-[10px] sm:text-[11px] opacity-55 mt-1.5">séances / mois</p></div>
            <div className="border-l pl-3" style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 45%, transparent)' }}><p className="font-galinoy italic text-[clamp(25px,6vw,38px)] leading-none">{avgDuration === null ? '—' : formatAvgDuration(avgDuration)}</p><p className="font-outfit text-[10px] sm:text-[11px] opacity-55 mt-1.5">durée moyenne</p></div>
            <div className="border-l pl-3" style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 45%, transparent)' }}><p className="font-galinoy italic text-[clamp(25px,6vw,38px)] leading-none">{metric.rewatchedFilmCount}</p><p className="font-outfit text-[10px] sm:text-[11px] opacity-55 mt-1.5">films retrouvés</p></div>
          </div>
          <p className="font-outfit text-[11px] opacity-45 mt-3">Au total, {formatTotalTime(metric.totalMinutes).value} {formatTotalTime(metric.totalMinutes).unit} de films vus en salle.</p>
        </section>

<ProfilCine
  key={`${dashView}-${activePeriodValue}`}
  summary={summary}
  userName={userName}
  onSelectFilm={setSelectedFilm}
/>

        <div className="max-w-[900px] mx-auto mt-12 pt-5 border-t" style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 55%, transparent)' }}>
          <button type="button" onClick={() => setShowDetails(true)} className="font-outfit text-[13px] font-semibold">
            Ouvrir toutes les séances et données détaillées →
          </button>
        </div>
      </main>
    </div>

    {/* ================================================================
        OVERLAYS
    ================================================================ */}
    {compareMode === 'selector' && (
      <CompareSelector
        dashView={dashView}
        dashValue={dashView === 'year' ? activeYear : activeMonth}
        availableYears={availableYears}
        availableMonthsRaw={availableMonthsRaw}
        onConfirm={(periods) => { setCompareSelections(periods); setCompareMode('view'); }}
        onClose={() => setCompareMode(false)}
      />
    )}

    {compareMode === 'view' && compareSelections.length > 0 && (
      <CompareView
        allMetrics={buildAllMetrics()}
        setSelectedFilm={setSelectedFilm}
        ratingScale={ratingScale}
        onClose={() => { setCompareMode(false); setCompareSelections([]); }}
      />
    )}

{showDetails && (
  <RawStatsView
    historyData={historyData}
    pricing={pricing}
    ratingScale={ratingScale}
    computeMetrics={computeMetrics}
    getPricingEvents={getPricingEvents}
    onClose={() => setShowDetails(false)}
  />
)}
  </>
);
}
