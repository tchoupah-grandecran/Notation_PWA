import { parseCinemaDate } from '../statsEngine';

const KEY = 'grandecran_last_seen';

function getFilmTimestamp(film, fallbackIndex) {
  const raw = film?.ratedAt ?? film?.createdAt ?? film?.timestamp;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return fallbackIndex;
}

export function saveLastSeenFilm(historyData, { order = 'asc' } = {}) {
  if (!Array.isArray(historyData)) return;

  let latest = null;
  let latestIso = '';
  let latestTie = -Infinity;

  historyData.forEach((film, index) => {
    if (!film?.affiche || !film?.titre) return;

    const iso = parseCinemaDate(film?.date)?.iso || '';
    if (!iso) return; // évite qu'une date invalide écrase un vrai dernier film

    const tie = order === 'desc' ? -index : getFilmTimestamp(film, index);

    const isMoreRecent =
      iso > latestIso || (iso === latestIso && tie > latestTie);

    if (isMoreRecent) {
      latest = film;
      latestIso = iso;
      latestTie = tie;
    }
  });

  if (latest) {
    localStorage.setItem(
      KEY,
      JSON.stringify({ titre: latest.titre, affiche: latest.affiche, iso: latestIso })
    );
  }
}

export function readLastSeenFilm() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export const clearLastSeenFilm = () => localStorage.removeItem(KEY);