const MISSING_VALUES = new Set(['', '?', '-', 'n/a', 'na', 'unknown', 'inconnu', 'inconnue', 'non renseigne', 'non renseignee']);
const GENERIC_GENRES = new Set(['cinema']);

export const normalizeRatingScale = (value) => Number(value) === 10 ? 10 : 5;

const normalizedText = (value) => String(value ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim()
  .toLocaleLowerCase('fr-FR');

export function parseCinemaDate(value) {
  if (value && typeof value === 'object' && typeof value.iso === 'string') {
    return parseCinemaDate(value.iso);
  }
  const raw = String(value ?? '').trim();
  let year;
  let month;
  let day;
  let match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);
  if (match) {
    [, day, month, year] = match;
  } else {
    match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    if (!match) return null;
    [, year, month, day] = match;
  }
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  const date = new Date(y, m - 1, d, 12);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return {
    year: y,
    month: m,
    day: d,
    iso: `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    weekday: date.getDay(),
  };
}

export function getSessionKey(session, index = 0) {
  if (session?.sheetRow !== undefined && session?.sheetRow !== null && String(session.sheetRow).trim()) {
    return `sheet:${String(session.sheetRow).trim()}`;
  }
  const date = parseCinemaDate(session?.date ?? session?.watchedOn)?.iso || 'undated';
  const id = String(session?.numero ?? session?.id ?? '').trim();
  if (id) return `${date}:${id}`;
  return `${date}:${normalizeMovieTitle(session?.titre ?? session?.title)}:${String(session?.heure ?? session?.time ?? '').trim()}:${index}`;
}

export function parseRating(value, ratingScale = 5) {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  const rating = Number(raw.replace(',', '.'));
  const scale = normalizeRatingScale(ratingScale);
  return Number.isFinite(rating) && rating >= 0 && rating <= scale ? rating : null;
}

export function parseDurationMinutes(value) {
  const raw = String(value ?? '').trim().toLowerCase();
  if (!raw || MISSING_VALUES.has(normalizedText(raw))) return null;
  let match = /^(\d{1,2})\s*h(?:\s*(\d{1,2}))?$/.exec(raw);
  if (match) {
    const hours = Number(match[1]);
    const minutes = Number(match[2] || 0);
    const total = hours * 60 + minutes;
    return minutes < 60 && total > 0 && total <= 600 ? total : null;
  }
  match = /^(\d{1,2}):(\d{2})$/.exec(raw);
  if (match) {
    const total = Number(match[1]) * 60 + Number(match[2]);
    return Number(match[2]) < 60 && total > 0 && total <= 600 ? total : null;
  }
  match = /^(\d{1,3})\s*(?:min|minutes?)?$/.exec(raw);
  if (!match) return null;
  const minutes = Number(match[1]);
  return minutes > 0 && minutes <= 600 ? minutes : null;
}

export function classifyLanguage(value) {
  const language = String(value ?? '').trim().toLocaleUpperCase('fr-FR');
  if (MISSING_VALUES.has(normalizedText(language))) return null;
  if (['FRA', 'FR', 'VF', 'VFF', 'VFQ', 'FRANCAIS', 'FRANÇAIS'].includes(language)) return 'vf';
  if (['VO', 'VOST', 'VOSTF', 'VOSTFR'].includes(language) || language.startsWith('VO ')) return 'vo';
  // The source stores the original language as a code (ENG, ITA, JAP, etc.).
  return language === 'FRA' ? 'vf' : 'vo';
}

export function hasExplicitHeart(value) {
  if (value === true || value === 1) return true;
  return ['1', 'true', 'oui', 'yes'].includes(normalizedText(value));
}

export function isFavoriteSession(session, ratingScale = 5) {
  const scale = normalizeRatingScale(ratingScale);
  const rating = parseRating(session?.note ?? session?.rating, scale);
  const ratingIsFavorite = rating !== null && (scale === 10 ? rating >= 9 : rating > 4.5);
  return hasExplicitHeart(session?.coupDeCoeur ?? session?.heart)
    || ratingIsFavorite;
}

export function normalizeMovieTitle(title) {
  return normalizedText(title)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .slice(0, 160);
}

export function getMovieKey(session) {
  const tmdbId = String(session?.tmdbId ?? '').trim();
  if (tmdbId) return `tmdb:${tmdbId}`;
  const title = normalizeMovieTitle(session?.titre ?? session?.title);
  return title ? `title:${title}` : null;
}

export function normalizeSession(session, index = 0, ratingScale = 5) {
  const source = session && typeof session === 'object' ? session : {};
  const date = parseCinemaDate(source.date ?? source.watchedOn);
  const rating = parseRating(source.note ?? source.rating, ratingScale);
  const durationMinutes = parseDurationMinutes(source.duree ?? source.duration);
  const language = classifyLanguage(source.langue ?? source.language);
  const languageRawText = String(source.langue ?? source.language ?? '').trim().toLocaleUpperCase('fr-FR');
  const languageRaw = MISSING_VALUES.has(normalizedText(languageRawText)) ? null : languageRawText;
  const roomText = String(source.salle ?? source.room ?? '').trim();
  const seatText = String(source.siege ?? source.place ?? source.seat ?? '').trim();
  const seatKey = normalizedText(seatText);
  const room = MISSING_VALUES.has(normalizedText(roomText)) ? null : roomText;
  const seat = MISSING_VALUES.has(seatKey)
    ? null
    : ['libre', 'placement libre'].includes(seatKey)
      ? 'Libre'
      : seatText.toLocaleUpperCase('fr-FR');
  const title = String(source.titre ?? source.title ?? '').trim();
  const genreText = String(source.genre ?? '').trim();
  const genres = genreText.split(',').map((genre) => genre.trim()).filter((genre) => !MISSING_VALUES.has(normalizedText(genre)) && !GENERIC_GENRES.has(normalizedText(genre)));
  const explicitHeart = hasExplicitHeart(source.coupDeCoeur ?? source.heart);
  const capucine = hasExplicitHeart(source.capucine ?? source.capucines);
  const scale = normalizeRatingScale(ratingScale);
  const movieKey = getMovieKey(source);

  return {
    ...source,
    source,
    sessionId: getSessionKey(source, index),
    title,
    movieKey,
    date,
    rating,
    ratingScale: scale,
    durationMinutes,
    language,
    languageRaw,
    room,
    seat,
    genres,
    explicitHeart,
    capucine,
    isFavorite: explicitHeart || (rating !== null && (scale === 10 ? rating >= 9 : rating > 4.5)),
  };
}

export function selectSessionsForPeriod(sessions, period = 'all', value = '') {
  const rows = Array.isArray(sessions) ? sessions : [];
  if (period === 'all') return rows;
  return rows.filter((session) => {
    const date = parseCinemaDate(session?.date ?? session?.watchedOn);
    if (!date) return false;
    if (period === 'year') return String(date.year) === String(value);
    if (period === 'month') {
      const [year, month] = String(value).split('-');
      return date.year === Number(year) && date.month === Number(month);
    }
    return false;
  });
}

function countBy(rows, getValue) {
  const counts = new Map();
  rows.forEach((row) => {
    const value = getValue(row);
    if (value === null || value === undefined || value === '') return;
    counts.set(value, (counts.get(value) || 0) + 1);
  });
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count, share: rows.length ? count / rows.length : 0 }))
    .sort((a, b) => b.count - a.count || String(a.name).localeCompare(String(b.name), 'fr'));
}

const isCustomPoster = (url) => typeof url === 'string' && url.includes('.public.blob.vercel-storage.com/');

const pickPoster = (a, b) => {
  const first = typeof a === 'string' && a.trim() ? a.trim() : null;
  const second = typeof b === 'string' && b.trim() ? b.trim() : null;
  if (!first) return second;
  if (!second) return first;
  if (!isCustomPoster(first) && isCustomPoster(second)) return second;
  return first;
};

export function buildUniqueFilms(sessions, ratingScale = 5) {
  const grouped = new Map();
  (Array.isArray(sessions) ? sessions : []).forEach((raw, index) => {
    const session = normalizeSession(raw, index, ratingScale);
    if (!session.movieKey) return;

    const current = grouped.get(session.movieKey) || {
      key: session.movieKey,
      title: session.title,
      poster: null,
      tmdbId: null,
      sessionCount: 0,
      favoriteSessionCount: 0,
      latestSession: null,
      latestRatedSession: null,
      highestRating: null,
      anyFavorite: false,
    };

    const sessionPoster = session.affiche || session.poster || null;
    current.sessionCount += 1;
    if (session.isFavorite) current.favoriteSessionCount += 1;
    current.anyFavorite ||= session.isFavorite;
    current.tmdbId ||= session.tmdbId ? String(session.tmdbId) : null;

    if (session.rating !== null) {
      current.highestRating = Math.max(current.highestRating ?? -Infinity, session.rating);
    }
    if (!current.latestSession || (session.date?.iso || '') >= (current.latestSession.date?.iso || '')) {
      current.latestSession = session;
    }
    if (
      session.rating !== null &&
      (!current.latestRatedSession || (session.date?.iso || '') >= (current.latestRatedSession.date?.iso || ''))
    ) {
      current.latestRatedSession = session;
      current.poster = pickPoster(sessionPoster, current.poster);
    } else {
      current.poster = pickPoster(current.poster, sessionPoster);
    }

    grouped.set(session.movieKey, current);
  });
  return [...grouped.values()];
}

export function summarizeSessions(sessions, ratingScale = 5) {
  const rows = (Array.isArray(sessions) ? sessions : []).map((session, index) => normalizeSession(session, index, ratingScale));
  const datedRows = rows.filter((row) => row.date);
  const ratedRows = rows.filter((row) => row.rating !== null);
  const timedRows = rows.filter((row) => row.durationMinutes !== null);
  const knownLanguageRows = rows.filter((row) => row.language !== null);
  const vfCount = knownLanguageRows.filter((row) => row.language === 'vf').length;
  const voCount = knownLanguageRows.filter((row) => row.language === 'vo').length;
  const favoriteRows = rows.filter((row) => row.isFavorite);
  const capucineCount = rows.filter((row) => row.capucine).length;
  const uniqueFilms = buildUniqueFilms(rows, ratingScale);
  const rewatchedFilms = uniqueFilms.filter((film) => film.sessionCount > 1);
  const uniqueRated = uniqueFilms.filter((film) => film.latestRatedSession);
  const normalizedNotes = ratedRows.map((row) => (row.rating / normalizeRatingScale(ratingScale)) * 5);
  const ratingDistribution = [1, 2, 3, 4, 5].map((rating) => ({
    rating,
    count: normalizedNotes.filter((note) => Math.round(note) === rating).length,
  }));
  const genreRows = rows.flatMap((row) => row.genres.map((genre) => ({ ...row, genre })));
  const genreCounts = countBy(genreRows, (row) => row.genre);
  const roomCounts = countBy(rows.filter((row) => row.room), (row) => row.room);
  const seatCounts = countBy(rows.filter((row) => row.seat), (row) => row.seat);
  const languageDistribution = countBy(rows.filter((row) => row.language), (row) => row.languageRaw);
  const dayCounts = Array.from({ length: 7 }, (_, weekday) => ({ weekday, count: datedRows.filter((row) => row.date.weekday === weekday).length }));
  const timeCounts = { Matin: 0, 'Après-midi': 0, Soirée: 0, Nuit: 0 };
  rows.forEach((row) => {
    const match = /^(\d{1,2}):(\d{2})/.exec(String(row.heure ?? '').trim());
    if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return;
    const hour = Number(match[1]);
    const bucket = hour < 12 ? 'Matin' : hour < 18 ? 'Après-midi' : hour < 22 ? 'Soirée' : 'Nuit';
    timeCounts[bucket] += 1;
  });
  const totalMinutes = timedRows.reduce((sum, row) => sum + row.durationMinutes, 0);
  const average = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  const topRoom = roomCounts[0] || null;
  const favoriteSeat = seatCounts[0] || null;

  return {
    sessions: rows,
    sessionCount: rows.length,
    datedSessionCount: datedRows.length,
    uniqueFilmCount: uniqueFilms.length,
    uniqueFilms,
    rewatchedFilmCount: rewatchedFilms.length,
    rewatchSessionCount: rewatchedFilms.reduce((sum, film) => sum + film.sessionCount - 1, 0),
    ratedSessionCount: ratedRows.length,
    ratedUniqueFilmCount: uniqueRated.length,
    averageRating: average(ratedRows.map((row) => row.rating)),
    uniqueAverageRating: average(uniqueRated.map((film) => film.latestRatedSession.rating)),
    ratingDistribution,
    favoriteSessionCount: favoriteRows.length,
    favoriteUniqueFilmCount: uniqueFilms.filter((film) => film.anyFavorite).length,
    capucineCount,
    totalMinutes,
    durationCount: timedRows.length,
    averageDurationMinutes: timedRows.length ? Math.round(totalMinutes / timedRows.length) : null,
    vfCount,
    voCount,
    languageCount: knownLanguageRows.length,
    languageDistribution,
    languageCoverage: rows.length ? knownLanguageRows.length / rows.length : 0,
    voPercent: knownLanguageRows.length ? Math.round((voCount / knownLanguageRows.length) * 100) : null,
    roomCounts,
    roomCount: rows.filter((row) => row.room).length,
    roomCoverage: rows.length ? rows.filter((row) => row.room).length / rows.length : 0,
    topRoom,
    seatCounts,
    seatCount: rows.filter((row) => row.seat).length,
    seatCoverage: rows.length ? rows.filter((row) => row.seat).length / rows.length : 0,
    favoriteSeat,
    genreCounts,
    genreCount: rows.filter((row) => row.genres.length > 0).length,
    dayCounts,
    timeCounts,
    byYear: datedRows.reduce((counts, row) => {
      counts[row.date.year] = (counts[row.date.year] || 0) + 1;
      return counts;
    }, {}),
  };
}

