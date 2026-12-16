export const SLOTS = 10;
export const TOP_MIN = 4;      // ratings out of 5
export const DOWN_MAX = 2.5;

const toKey = (title) => String(title || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/\s+/g, ' ').trim().toLowerCase();

const parseDate = (value) => {
  const [d, m, y] = String(value || '').split('/').map((p) => parseInt(p, 10));
  if (!d || !m || Number.isNaN(y)) return null;
  const year = y < 100 ? 2000 + y : y;
  return { year, time: new Date(year, m - 1, d).getTime() };
};

const parseRating = (value) => {
  const n = parseFloat(String(value ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

export function getYears(history = []) {
  const years = history.map((f) => parseDate(f.date)?.year).filter(Boolean);
  return [...new Set(years)].sort((a, b) => b - a);
}

// One entry per unique film seen that year, keeping the latest rating.
export function getYearFilms(history = [], year) {
  const rows = history
    .map((row) => ({ row, date: parseDate(row.date) }))
    .filter((x) => x.date?.year === year && x.row.titre)
    .sort((a, b) => b.date.time - a.date.time);

  const films = [];
  rows.forEach(({ row }) => {
    const titleKey = toKey(row.titre);
    const tmdbId = row.tmdbId ? String(row.tmdbId) : '';
    const rating = parseRating(row.note);
    const found = films.find((f) => (tmdbId && f.tmdbId === tmdbId)
      || (f.titleKey === titleKey && (!tmdbId || !f.tmdbId)));
    if (found) {
      found.tmdbId ||= tmdbId;
      found.affiche ||= row.affiche;
      found.rating ??= rating;
    } else {
      films.push({ titleKey, tmdbId, rating, titre: row.titre, affiche: row.affiche, date: row.date });
    }
  });
  return films;
}

export function findFilm(films, slot) {
  if (!slot) return null;
  return (slot.tmdbId && films.find((f) => f.tmdbId === slot.tmdbId))
    || films.find((f) => f.titleKey === slot.titleKey) || null;
}

export const isEligible = (film, list) => film.rating !== null
  && (list === 'top' ? film.rating >= TOP_MIN : film.rating <= DOWN_MAX);

// Index 0 is the most extreme slot: TOP 1, or the worst film (number N).
export const rankOf = (index, list, total) => (list === 'top' ? index + 1 : total - index);

export function getPosterUrl(url) {
  if (!url) return '';
  const base = import.meta.env.DEV ? '/tmdb-proxy' : '/api/proxy-image';
  return `${base}?url=${encodeURIComponent(url)}`;
}

// Filled slots, then the slides: cover, pairs (10→3), solos (2, 1), recap, CTA.
export function buildSlidePlan(slots, films, list) {
  const items = slots.map((slot, i) => {
    const film = findFilm(films, slot);
    return film && { index: i, rank: rankOf(i, list, films.length), film, comment: slot.comment.trim() };
  });
  const pick = (indexes) => indexes.map((i) => items[i]).filter(Boolean);
  const pairs = [[9, 8], [7, 6], [5, 4], [3, 2]].map(pick).filter((g) => g.length);
  const solos = [[1], [0]].map(pick).filter((g) => g.length);
  const all = items.filter(Boolean);
  return {
    count: all.length,
    slides: [
      { type: 'cover' },
      ...pairs.map((group) => ({ type: 'pair', items: group })),
      ...solos.map((group) => ({ type: 'solo', items: group })),
      { type: 'recap', items: all },
      { type: 'cta' },
    ],
  };
}