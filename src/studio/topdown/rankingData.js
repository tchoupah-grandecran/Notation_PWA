export const SLOTS = 10;
export const TOP_MIN = 4;
export const DOWN_MAX = 2;

const keyOf = (title) => String(title || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
const dateOf = (value) => {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(String(value || ''));
  if (!match) return null;
  const day = Number(match[1]), month = Number(match[2]);
  const year = Number(match[3]) < 100 ? 2000 + Number(match[3]) : Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return { year, time: date.getTime() };
};
const ratingOf = (value) => {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const num = Number(String(value).trim().replace(',', '.'));
  return Number.isFinite(num) && num >= 0 && num <= 5 ? num : null;
};
export const getYears = (history = []) => [...new Set(history.map((row) => dateOf(row.date)?.year).filter(Boolean))].sort((a, b) => b - a);
export function getYearFilms(history = [], year) {
  const rows = history.map((row) => ({ row, date: dateOf(row.date) }))
    .filter(({ row, date }) => date?.year === year && row.titre)
    .sort((a, b) => b.date.time - a.date.time);
  const films = [];
  for (const { row } of rows) {
    const titleKey = keyOf(row.titre);
    const tmdbId = row.tmdbId ? String(row.tmdbId) : '';
    const rating = ratingOf(row.note);
    const existing = films.find((item) => (tmdbId && item.tmdbId === tmdbId) || (item.titleKey === titleKey && (!tmdbId || !item.tmdbId)));
    if (existing) {
      existing.tmdbId ||= tmdbId;
      existing.affiche ||= row.affiche;
      existing.rating ??= rating;
    } else films.push({ titleKey, tmdbId, rating, titre: row.titre, affiche: row.affiche, date: row.date });
  }
  return films;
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
  const rated = films.filter((f) => f.rating !== null);
  const average = rated.length ? rated.reduce((sum, f) => sum + f.rating, 0) / rated.length : null;
  return { total: films.length, rated: rated.length, average, top: rated.filter((f) => f.rating >= TOP_MIN).length, down: rated.filter((f) => f.rating <= DOWN_MAX).length };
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
