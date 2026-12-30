import { parseCinemaDate } from '../statsEngine';

const POOL_KEY = 'grandecran_splash_pool';
const RECENT_KEY = 'grandecran_splash_recent';
const LEGACY_NEXT_KEY = 'grandecran_splash';
const POOL_SIZE = 8; // 5 à 10 films en réserve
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

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function preloadFilm({ id, iso, film }, startedAt) {
  return new Promise((resolve) => {
    const affiche = toPoster(String(film.affiche));
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      if (startedAt !== generation) return resolve(null);
      resolve({ id, titre: film.titre, affiche, iso });
    };
    image.onerror = () => resolve(null);
    image.src = affiche;
  });
}

export async function prepareNextSplashFilm(historyData, ratingScale) {
  remove('grandecran_last_seen');
  remove(LEGACY_NEXT_KEY);
  if (prepared || !Array.isArray(historyData) || !historyData.length) return;

  const films = getEligibleFilms(historyData, (Number(ratingScale) || 5) / 2);
  if (!films.length) {
    remove(POOL_KEY);
    return;
  }
  prepared = true;

  const limit = Math.min(MAX_RECENT, Math.floor(films.length / 2));
  const storedRecent = read(RECENT_KEY);
  const recent = limit && Array.isArray(storedRecent) ? storedRecent.slice(-limit) : [];

  const fresh = films.filter(({ id }) => !recent.includes(id));
  const candidates = shuffle(fresh.length >= POOL_SIZE ? fresh : [...fresh, ...films.filter((f) => !fresh.includes(f))]);

  const startedAt = generation;
  const targetCount = Math.min(POOL_SIZE, candidates.length);
  const loaded = [];

  // Précharge en petits lots pour ne pas saturer une connexion faible
  for (let i = 0; i < candidates.length && loaded.length < targetCount; i += 3) {
    if (startedAt !== generation) return;
    const batch = candidates.slice(i, i + 3);
    const results = await Promise.all(batch.map((entry) => preloadFilm(entry, startedAt)));
    for (const item of results) {
      if (item && loaded.length < targetCount) loaded.push(item);
    }
  }

  if (startedAt !== generation || !loaded.length) return;

  // Fusionne avec l'ancien pool si besoin pour garder de la réserve au prochain lancement
  const existingPool = Array.isArray(read(POOL_KEY)) ? read(POOL_KEY) : [];
  const merged = [...loaded];
  for (const old of existingPool) {
    if (merged.length >= POOL_SIZE) break;
    if (!merged.some((m) => m.affiche === old.affiche)) merged.push(old);
  }

  write(POOL_KEY, merged);
  if (limit) {
    const ids = loaded.map((x) => x.id).filter(Boolean);
    write(RECENT_KEY, [...recent, ...ids].slice(-limit));
  }
}

export function readSplashPool() {
  const pool = read(POOL_KEY);
  if (Array.isArray(pool) && pool.length) return pool;
  const legacy = read(LEGACY_NEXT_KEY);
  return legacy ? [legacy] : [];
}

export const readSplashFilm = () => readSplashPool()[0] ?? null;

export function clearSplashFilm() {
  generation += 1;
  prepared = false;
  remove(LEGACY_NEXT_KEY);
  remove(POOL_KEY);
  remove(RECENT_KEY);
}