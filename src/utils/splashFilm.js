import { parseCinemaDate } from '../statsEngine';

const NEXT_KEY = 'grandecran_splash';
const RECENT_KEY = 'grandecran_splash_recent';
const MAX_RECENT = 20;

let prepared = false; // un seul tirage par lancement
let generation = 0; // annule un préchargement après déconnexion

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Stockage indisponible : l'appli continue sans.
  }
}

function remove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Idem.
  }
}

const toNote = (value) => Number(String(value ?? '').replace(',', '.'));

const toPoster = (url) =>
  url.replace(/(image\.tmdb\.org\/t\/p\/)(original|w\d+)\//, '$1w780/');

const normalize = (title) =>
  String(title)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

function getEligibleFilms(historyData, minNote) {
  const latest = new Map();

  for (const film of historyData) {
    const iso = parseCinemaDate(film?.date)?.iso;
    if (!iso || !film.titre) continue;

    const id = film.tmdbId ? `tmdb:${film.tmdbId}` : `titre:${normalize(film.titre)}`;
    const known = latest.get(id);
    if (!known || iso >= known.iso) latest.set(id, { id, iso, film });
  }

  return [...latest.values()].filter(
    ({ film }) => film.affiche && toNote(film.note) >= minNote
  );
}

export function prepareNextSplashFilm(historyData, ratingScale) {
  remove('grandecran_last_seen'); // ancienne clé
  if (prepared || !Array.isArray(historyData) || !historyData.length) return;

  const films = getEligibleFilms(historyData, (Number(ratingScale) || 5) / 2);
  if (!films.length) {
    remove(NEXT_KEY);
    return;
  }
  prepared = true;

  const limit = Math.min(MAX_RECENT, Math.floor(films.length / 2));
  const stored = read(RECENT_KEY);
  const recent = limit && Array.isArray(stored) ? stored.slice(-limit) : [];
  const pool = films.filter(({ id }) => !recent.includes(id));
  const { id, iso, film } = pool[Math.floor(Math.random() * pool.length)];

  const affiche = toPoster(String(film.affiche));
  const startedAt = generation;
  const image = new Image();
  image.onload = () => {
    if (startedAt !== generation) return;
    write(NEXT_KEY, { titre: film.titre, affiche, iso });
    if (limit) write(RECENT_KEY, [...recent, id].slice(-limit));
  };
  image.src = affiche;
}

export const readSplashFilm = () => read(NEXT_KEY);

export function clearSplashFilm() {
  generation += 1;
  prepared = false;
  remove(NEXT_KEY);
  remove(RECENT_KEY);
}