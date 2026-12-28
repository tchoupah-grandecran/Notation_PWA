import { parseCinemaDate } from '../statsEngine';

const KEY = 'grandecran_last_seen';

export function saveLastSeenFilm(historyData) {
  let latest = null;
  let latestIso = '';
  for (const film of historyData) {
    const iso = parseCinemaDate(film?.date)?.iso || '';
    if (film?.affiche && film?.titre && iso >= latestIso) {
      latest = film;
      latestIso = iso;
    }
  }
  if (latest) localStorage.setItem(KEY, JSON.stringify({ titre: latest.titre, affiche: latest.affiche, iso: latestIso }));
}

export function readLastSeenFilm() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export const clearLastSeenFilm = () => localStorage.removeItem(KEY);