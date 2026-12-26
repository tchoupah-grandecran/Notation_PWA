import { buildUniqueFilms, normalizeMovieTitle, parseCinemaDate, parseRating, summarizeSessions } from '../../statsEngine';

export const SLOTS = 10;
export const TOP_MIN = 4;
export const DOWN_MAX = 2;

const keyOf = normalizeMovieTitle;
const dateOf = (value) => {
  const date = parseCinemaDate(value);
  return date ? { year: date.year, time: new Date(`${date.iso}T12:00:00`).getTime() } : null;
};
const ratingOf = (value) => {
  return parseRating(value, 5);
};
export const getYears = (history = []) => [...new Set(history.map((row) => dateOf(row.date)?.year).filter(Boolean))].sort((a, b) => b - a);
export function getYearFilms(history = [], year) {
  const sessions = history.filter((row) => dateOf(row?.date)?.year === Number(year) && row?.titre);
  return buildUniqueFilms(sessions, 5)
    .map((film) => {
      const source = film.latestRatedSession?.source || film.latestSession?.source || {};
      return {
        titleKey: keyOf(film.title),
        tmdbId: film.tmdbId || '',
        rating: film.latestRatedSession?.rating ?? null,
        titre: film.title,
        affiche: film.poster || source.affiche || '',
        date: film.latestSession?.date?.iso || source.date || '',
      };
    })
    .sort((a, b) => (dateOf(b.date)?.time || 0) - (dateOf(a.date)?.time || 0));
}
export const filmKey = (film) => film?.tmdbId ? `tmdb:${film.tmdbId}` : `title:${film?.titleKey || ''}`;
export function findFilm(films, slot) {
  if (!slot) return null;
  return (slot.tmdbId && films.find((f) => f.tmdbId === String(slot.tmdbId))) || films.find((f) => f.titleKey === slot.titleKey) || null;
}
export const isEligible = (film, list) => film?.rating != null && (list === 'top' ? film.rating >= TOP_MIN : film.rating <= DOWN_MAX);
export const rankOf = (index, list, total) => list === 'top' ? index + 1 : total - index;
export const visibleLimit = (total) => Math.min(SLOTS, total);
export function getPosterUrl(url) {
  if (!url) return '';
  const base = import.meta.env.DEV ? '/tmdb-proxy' : '/api/proxy-image';
  return `${base}?url=${encodeURIComponent(url)}`;
}
export function getYearStats(films) {
  const summary = summarizeSessions(films, 5);
  const rated = summary.sessions.filter((film) => film.rating !== null);
  return {
    total: summary.sessionCount,
    uniqueFilms: summary.uniqueFilmCount,
    rated: summary.ratedSessionCount,
    average: summary.averageRating,
    top: rated.filter((film) => film.rating >= TOP_MIN).length,
    down: rated.filter((film) => film.rating <= DOWN_MAX).length,
  };
}
export function buildSlidePlan(slots, films, list) {
  // Positions are continuous. Reject missing/deleted/non-eligible/duplicate items instead of silently renumbering.
  const entries = (slots || []).filter(Boolean);
  const items = entries.map((slot, index) => {
    const film = findFilm(films, slot);
    return film ? { film, rank: rankOf(index, list, films.length), comment: String(slot.comment || '').slice(0, 180) } : null;
  });
  const valid = items.every(Boolean) && entries.length <= visibleLimit(films.length) && items.every((item) => isEligible(item.film, list))
    && new Set(items.map((item) => filmKey(item.film))).size === items.length;
  if (!valid || items.length < 2) return { count: items.length, valid: false, slides: [], stats: getYearStats(films) };
  const reverse = [...items].reverse();
  const supporting = reverse.slice(0, -2);
  const pairs = [];
  for (let i = 0; i < supporting.length; i += 2) pairs.push({ type: 'pair', items: supporting.slice(i, i + 2) });
  return { count: items.length, valid: true, stats: getYearStats(films), slides: [
    { type: 'cover', items }, { type: 'stats' }, ...pairs,
    { type: 'solo', items: [items[1]], feature: false },
    ...(items[1].comment ? [{ type: 'note', items: [items[1]] }] : []),
    { type: 'solo', items: [items[0]], feature: true },
    ...(items[0].comment ? [{ type: 'note', items: [items[0]] }] : []),
    { type: 'recap', items }, { type: 'cta' },
  ] };
}
