const TMDB_API_KEY = import.meta.env.VITE_TMDB_API_KEY;

import { normalizeMovieTitle } from './statsEngine';

export const isCustomPoster = (url) => String(url || '').includes('.public.blob.vercel-storage.com/');
const posterKeys = (f) => [f.tmdbId && `id:${f.tmdbId}`, `t:${normalizeMovieTitle(f.titre)}`].filter(Boolean);

export const applyCustomPosters = (history) => {
  const custom = new Map();
  history.filter((f) => isCustomPoster(f.affiche)).forEach((f) =>
    posterKeys(f).forEach((k) => custom.has(k) || custom.set(k, f.affiche)));
  return history.map((f) => {
    const url = posterKeys(f).map((k) => custom.get(k)).find(Boolean);
    return url && !isCustomPoster(f.affiche) ? { ...f, affiche: url } : f;
  });
};

const FILMS_RANGE = "DB!A:P";
const FILMS_APPEND_RANGE = "DB!A:P";

const readGoogleApiResponse = async (response, fallbackMessage) => {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const apiMessage = typeof payload.error === 'string'
      ? payload.error
      : payload.error?.message;
    const error = new Error(apiMessage || fallbackMessage);
    error.status = response.status;
    throw error;
  }
  return payload;
};

// ─── E-mails tout juste notés (garde-fou de 3 min le temps que Gmail passe le mail en "lu") ───
const PROCESSED_KEY = 'grandecran_processed_messages';
const PROCESSED_TTL_MS = 3 * 60 * 1000;

const readProcessedMessages = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(PROCESSED_KEY) || '{}');
    const now = Date.now();
    // Les entrées expirées (et l'ancien format tableau) sont ignorées
    return Object.fromEntries(
      Object.entries(raw).filter(([, ts]) => now - Number(ts) < PROCESSED_TTL_MS)
    );
  } catch {
    return {};
  }
};

const getProcessedMessageIds = () => new Set(Object.keys(readProcessedMessages()));

const rememberProcessedMessage = (messageId) => {
  if (!messageId) return;
  try {
    const entries = readProcessedMessages();
    entries[messageId] = Date.now();
    localStorage.setItem(PROCESSED_KEY, JSON.stringify(entries));
  } catch {
    /* stockage indisponible : on ignore */
  }
};

const GMAIL_SCAN_QUERIES = [
  'subject:"Confirmation de commande les cinémas Pathé" is:unread newer_than:180d',
  '(from:ticketcine.fr OR subject:"Vos places pour") is:unread newer_than:180d',
  '(from:cineville.fr OR subject:"Confirmation de votre commande Cinéville") is:unread newer_than:180d',
];

const MONTHS_FR = {
  janvier: 1,
  fevrier: 2,
  février: 2,
  mars: 3,
  avril: 4,
  mai: 5,
  juin: 6,
  juillet: 7,
  aout: 8,
  août: 8,
  septembre: 9,
  octobre: 10,
  novembre: 11,
  decembre: 12,
  décembre: 12,
};

// Décodage Base64
const decodeEmailBody = (data) => {
  if (!data) return "";
  try {
    let base64 = data.replace(/-/g, '+').replace(/_/g, '/');
    return decodeURIComponent(escape(atob(base64)));
  } catch (e) { return ""; }
};

// Utilitaire pour nettoyer les caractères HTML (&amp;, &#39; etc.)
const decodeHtmlEntities = (text) => {
  const textArea = document.createElement('textarea');
  textArea.innerHTML = text;
  return textArea.value;
};

const stripHtml = (html = "") => {
  const normalized = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<\/tr>/gi, "\n")
    .replace(/<\/li>/gi, "\n");
  return decodeHtmlEntities(normalized.replace(/<[^>]*>/g, " "))
    .replace(/\u200B|\u200C|\u200D|\uFEFF/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};

const normalizeWhitespace = (text = "") =>
  decodeHtmlEntities(String(text))
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const cleanTitle = (title = "") =>
  normalizeWhitespace(title)
    .replace(/^Film\s*:?\s*/i, "")
    .replace(/^Titre du film\s*:?\s*/i, "")
    .replace(/^La Soirée des Passionnés\s*:\s*/i, "")
    .trim();

const normalizeTime = (time = "") => {
  const m = String(time).match(/(\d{1,2})\s*[:h]\s*(\d{2})/i);
  if (!m) return "";
  return `${m[1].padStart(2, "0")}:${m[2]}`;
};

const normalizeDateParts = (day, month, year) => {
  const y = String(year).length === 2 ? `20${year}` : String(year);
  return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${y}`;
};

const normalizeNumericDate = (date = "") => {
  const compact = String(date).match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compact) return normalizeDateParts(compact[3], compact[2], compact[1]);

  const m = String(date).match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
  if (!m) return "";
  return normalizeDateParts(m[1], m[2], m[3]);
};

const parseFrenchDateTime = (text = "") => {
  const compact = text.match(/\b(\d{4})(\d{2})(\d{2})\b/);
  if (compact) return { date: normalizeNumericDate(compact[0]) };

  const numeric = text.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})(?:\s*(?:à|a|-|,)?\s*(\d{1,2}[:h]\d{2}))?/i);
  if (numeric) {
    return {
      date: normalizeDateParts(numeric[1], numeric[2], numeric[3]),
      heure: normalizeTime(numeric[4] || ""),
    };
  }

  const french = text.match(
    /(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)?\s*(\d{1,2})\s+(janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre)\s+(\d{4})(?:\s*(?:à|a)\s*(\d{1,2}[:h]\d{2}))?/i
  );
  if (!french) return {};
  return {
    date: normalizeDateParts(french[1], MONTHS_FR[french[2].toLowerCase()], french[3]),
    heure: normalizeTime(french[4] || ""),
  };
};

const durationFromMinutes = (minutes) => {
  if (!minutes || minutes < 45) return "";
  return `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, "0")}`;
};

const computeDurationFromTimes = (start, end, trailerMinutes = 0) => {
  const s = normalizeTime(start);
  const e = normalizeTime(end);
  if (!s || !e) return "";
  const [sh, sm] = s.split(":").map(Number);
  const [eh, em] = e.split(":").map(Number);
  const startMin = sh * 60 + sm;
  let endMin = eh * 60 + em;
  if (endMin < startMin) endMin += 1440;
  return durationFromMinutes(endMin - startMin - trailerMinutes);
};

const extractHeader = (payload, name) =>
  payload?.headers?.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value || "";

const getMessageFingerprint = (film) =>
  [film?.titre, film?.date, film?.heure]
    .map((v) => normalizeWhitespace(v || "").toLowerCase())
    .join("|");

// Recherche récursive des différentes parties de l'email
const findEmailPart = (parts, mimeType) => {
  if (!parts) return null;
  for (const p of parts) {
    if (p.mimeType === mimeType) return p.body?.data;
    if (p.parts) {
      const found = findEmailPart(p.parts, mimeType);
      if (found) return found;
    }
  }
  return null;
};

const findAllEmailParts = (payload, mimeType, acc = []) => {
  if (!payload) return acc;
  if (payload.mimeType === mimeType && payload.body?.data) acc.push(payload.body.data);
  if (payload.parts) payload.parts.forEach((part) => findAllEmailParts(part, mimeType, acc));
  return acc;
};

// ==========================================
// PARSING EMAIL PATHÉ (Logique Originale Restaurée)
// ==========================================
const parsePatheEmail = (htmlBody, plainBody) => {
  const html = htmlBody || "";
  const plain = plainBody || html.replace(/<[^>]*>?/gm, ' ') || "";
  const data = {};

  // ── Titre ──────────────────────────────────────────────────────────────
  let m = html.match(/<h1[^>]*>\s*<span[^>]*><\/span>\s*([^<]+)\s*<\/h1>/i);
  if (!m) m = html.match(/<h1[^>]*>\s*([^<]+)\s*<\/h1>/i);
  if (!m) m = plain.match(/Film\s*:?\s*([^\n\r]+)/i);
  if (!m) return null;

  let titre = m[1].replace(/\s+/g, ' ').trim();
  titre = titre.replace(/^La Soirée des Passionnés\s*:\s*/i, '').trim();
  data.titre = decodeHtmlEntities(titre);

  // ── Date & heure ────────────────────────────────────────────────────────
  m = html.match(/(?:Lundi|Mardi|Mercredi|Jeudi|Vendredi|Samedi|Dimanche)?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})[,\s]*(\d{1,2}[:h]\d{2})/i);
  if (m) {
    data.date = m[1].replace(/-/g, '/');
    data.heure = m[2].replace('h', ':');
  } else {
    m = html.match(/(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/);
    if (m) data.date = m[1].replace(/-/g, '/');
    m = html.match(/(\d{1,2}[:h]\d{2})/);
    if (m) data.heure = m[1].replace('h', ':');
  }

  // Ajout de l'année et formatage strict DD/MM/YYYY pour notre PWA
  if (data.date) {
    const parts = data.date.split('/');
    if (parts.length === 3) {
      data.annee = parts[2].length === 2 ? "20" + parts[2] : parts[2];
      // On s'assure que le jour et le mois ont toujours 2 chiffres (ex: "5/4/2023" devient "05/04/2023")
      data.date = `${parts[0].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${data.annee}`;
    }
  }

  // ── Durée — Stratégie de secours via Email ──────────────────────────────
  // On ne garde ici que le calcul basé sur l'email.
  // La durée officielle TMDB sera injectée plus tard dans getFilmsANoter.

  if (data.heure) {
    // On cherche l'heure de fin dans le HTML ou le Plain Text
    const finMatch = html.match(/Fin\s+pr[ée]vue\s+[àa]\s+(\d{1,2}[:h]\d{2})/i)
                  || plain.match(/Fin\s+pr[ée]vue\s+[àa]\s+(\d{1,2}[:h]\d{2})/i);

    if (finMatch) {
      // Normalisation des formats (20h15 -> 20:15)
      const startParts = data.heure.replace('h', ':').split(':').map(Number);
      const endParts   = finMatch[1].replace('h', ':').split(':').map(Number);

      const startMin = startParts[0] * 60 + startParts[1];
      let endMin     = endParts[0] * 60 + endParts[1];

      // Gestion du passage à minuit (si fin < début)
      if (endMin < startMin) endMin += 1440;

      // Calcul : Durée totale - 15 minutes (publicités/bandes-annonces)
      const diff = endMin - startMin - 15;

      if (diff >= 45) {
        data.duree = `${Math.floor(diff / 60)}h${String(diff % 60).padStart(2, '0')}`;
      }
    }
  }

  // ── Salle & siège (Version assouplie) ──────────────────────────────────
  // 1. Extraction de la Salle
  let salleMatch = html.match(/Salle\s+([A-Z0-9\s]+?)(?=\s*[-–<,]|\n|$)/i)
    || plain.match(/Salle\s+([A-Z0-9\s]+?)(?=\s*[-–<,]|\n|$)/i);
  if (salleMatch) {
    // AJOUT : On préfixe par "Salle "
    data.salle = "Salle " + salleMatch[1].trim();
  } else {
    // Fallback si la 1ère méthode échoue
    let oldRoomMatch = html.match(/Salle\s+([A-Z0-9][A-Z0-9 ]{0,18})/i) || plain.match(/Salle\s+([A-Z0-9][A-Z0-9 ]{0,18})/i);
    // AJOUT : On préfixe par "Salle "
    if (oldRoomMatch) data.salle = "Salle " + oldRoomMatch[1].trim();
  }

  // 2. Extraction du Siège (Prend en compte Rang, Fauteuil, Place, Siège...)
  let rangMatch = html.match(/Rang\s+([A-Z0-9]+)/i) || plain.match(/Rang\s+([A-Z0-9]+)/i);
  let placeMatch = html.match(/(?:Place|Fauteuil)\s*(?:n°|N°)?\s*([A-Z0-9]+)/i) || plain.match(/(?:Place|Fauteuil)\s*(?:n°|N°)?\s*([A-Z0-9]+)/i);

  if (rangMatch && placeMatch) {
    // S'il y a un rang ET un siège (ex: "K / 14")
    data.siege = `${rangMatch[1].trim()} / ${placeMatch[1].trim()}`;
  } else if (placeMatch) {
    // S'il n'y a que le siège
    data.siege = placeMatch[1].trim();
  } else {
    // Si aucune information de place/fauteuil n'a été trouvée
    data.siege = "Libre";
  }

  // ── Langue (Version assouplie & VF -> FRA) ──────────────────────────────
  let langMatch = html.match(/\b(VF|VOST|VOSTF|VOSTFR|VO|VFQ)\b/i) || plain.match(/\b(VF|VOST|VOSTF|VOSTFR|VO|VFQ)\b/i);
  if (langMatch) {
    let l = langMatch[1].toUpperCase().replace('VOSTFR', 'VOST').replace('VOSTF', 'VOST');
    // CONVERSION : VF ou VFQ devient FRA
    data.langue = (l === 'VF' || l === 'VFQ') ? 'FRA' : l;
  } else {
    let fallbackMatch = html.match(/(VF|VOST|VO|VFQ)/i) || plain.match(/(VF|VOST|VO|VFQ)/i);
    if (fallbackMatch) {
      let l = fallbackMatch[1].toUpperCase();
      data.langue = (l === 'VF' || l === 'VFQ') ? 'FRA' : l;
    } else {
      data.langue = "?";
    }
  }

  return data;
};

const parseTicketcineEmail = (htmlBody, plainBody, meta = {}) => {
  const html = htmlBody || "";
  const text = stripHtml(`${plainBody || ""}\n${html}`);
  const sourceText = `${meta.from || ""} ${meta.subject || ""} ${text}`;
  if (!/ticketcine|400\s*coups|cotecine|Vos places pour/i.test(sourceText)) return null;

  const data = {
    source: "ticketcine",
    cinema: "",
    langue: "?",
    parseConfidence: 0,
  };

  const cinemaMatch = text.match(/Cin[ée]ma\s+[^,\n]+(?:Les\s+400\s+Coups|400\s+Coups)/i)
    || html.match(/Logo du cin[ée]ma:\s*([^"]+)/i);
  if (cinemaMatch) data.cinema = normalizeWhitespace(cinemaMatch[0] || cinemaMatch[1]);

  const subjectTitle = meta.subject?.match(/Vos places pour\s+(.+?)\s+le\s+/i);
  const titleMatch = text.match(/Film\s*:\s*([^\n\r]+)/i)
    || text.match(/\n\s*([^\n\r]{2,80})\s*\n\s*IMPRIMER/i)
    || subjectTitle;
  if (titleMatch) data.titre = cleanTitle(titleMatch[1]);

  const sessionLine = text.match(/S[ée]ance du\s+([^\n\r]+?)(?:\n|Film\s*:)/i)
    || text.match(/((?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\s+\d{1,2}\s+\w+\s+\d{4}\s+(?:à|a)\s+\d{1,2}[:h]\d{2})/i);
  const dt = parseFrenchDateTime(sessionLine?.[1] || meta.subject || text);
  if (dt.date) data.date = dt.date;
  if (dt.heure) data.heure = dt.heure;

  const endMatch = text.match(/fin pr[ée]vue pour\s+(\d{1,2}[:h]\d{2})/i);
  const explicitDuration = text.match(/Dur[ée]e\s*:\s*(\d{1,2})h(\d{2})/i);
  if (explicitDuration) {
    data.duree = `${Number(explicitDuration[1])}h${explicitDuration[2]}`;
  } else if (data.heure && endMatch) {
    data.duree = computeDurationFromTimes(data.heure, endMatch[1], 0);
  }

  const roomMatch = text.match(/\bSALLE\s+([A-Z0-9]+)/i);
  if (roomMatch) data.salle = `Salle ${roomMatch[1].trim()}`;

  const priceMatch = text.match(/Montant TTC\s*:\s*([\d,.]+)\s*euros/i)
    || text.match(/soit\s+([\d,.]+)\s*euros/i);
  if (priceMatch) data.depense = priceMatch[1].replace(".", ",");

  const reservationMatch = text.match(/N[°o]\s*de r[ée]servation\s*:\s*([A-Z0-9-]+)/i)
    || html.match(/QR code de la r[ée]servation:\s*([A-Z0-9-]+)/i);
  if (reservationMatch) data.bookingRef = reservationMatch[1];

  data.parseConfidence = ["titre", "date", "heure"].filter((key) => data[key]).length / 3;
  return data.titre && data.date && data.heure ? data : null;
};

const parseCinevilleEmail = (htmlBody, plainBody, meta = {}) => {
  const text = stripHtml(`${plainBody || ""}\n${htmlBody || ""}`);
  const sourceText = `${meta.from || ""} ${meta.subject || ""} ${text}`;
  if (!/cineville|cinéville|ws2\.cineville/i.test(sourceText)) return null;

  const data = {
    source: "cineville",
    cinema: "Cinéville",
    langue: "?",
    parseConfidence: 0,
  };

  const titleMatch = text.match(/Titre du film\s*:\s*([^\n\r]+)/i);
  if (titleMatch) data.titre = cleanTitle(titleMatch[1]);

  const dateMatch = text.match(/Date de la s[ée]ance\s*:\s*(\d{8}|\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})/i);
  if (dateMatch) {
    const normalized = normalizeNumericDate(dateMatch[1]);
    if (normalized) data.date = normalized;
  }

  const timeMatch = text.match(/Heure de la s[ée]ance\s*:\s*(\d{1,2}[:h]\d{2})(?::\d{2})?/i);
  if (timeMatch) data.heure = normalizeTime(timeMatch[1]);

  const bookingMatch = text.match(/Code Barre Billet\s*:\s*([A-Z0-9-]+)/i);
  if (bookingMatch) data.bookingRef = bookingMatch[1];

  data.parseConfidence = ["titre", "date", "heure"].filter((key) => data[key]).length / 3;
  return data.titre && data.date && data.heure ? data : null;
};

const EMAIL_PARSERS = [
  { id: "ticketcine", parse: parseTicketcineEmail },
  { id: "cineville", parse: parseCinevilleEmail },
  { id: "pathe", parse: (html, plain) => {
    const parsed = parsePatheEmail(html, plain);
    return parsed ? { ...parsed, source: "pathe", cinema: "Pathé", parseConfidence: 1 } : null;
  }},
];

const parseCinemaEmail = (html, plain, meta) => {
  for (const parser of EMAIL_PARSERS) {
    const parsed = parser.parse(html, plain, meta);
    if (parsed) return { parserId: parser.id, ...parsed };
  }
  return null;
};

const pickTmdbMovieCandidate = (results, title, year) => {
  const normalize = (value) => String(value || '').trim().toLocaleLowerCase();
  const wanted = normalize(title);
  const requestedYear = String(year || '').match(/\b\d{4}\b/)?.[0] || '';
  const yearMatches = requestedYear
    ? results.filter((movie) => movie.release_date?.startsWith(requestedYear))
    : results;
  if (requestedYear && yearMatches.length === 0) return null;
  const exact = yearMatches.filter((movie) => [movie.title, movie.original_title].some((candidate) => normalize(candidate) === wanted));
  const pool = exact.length ? exact : yearMatches;
  return [...pool].sort((a, b) => String(b.release_date || '').localeCompare(String(a.release_date || '')))[0] || null;
};

// Récupération TMDB
const getMovieDataFromTMDB = async (titre, annee) => {
  const TMDB_API_KEY = import.meta.env.VITE_TMDB_API_KEY;
  const emptyResult = { affiche: null, tmdbId: '', genre: 'Cinéma', tmdbDuree: null };
  if (!titre || !TMDB_API_KEY) return { ...emptyResult, tmdbLookupStatus: 'unavailable' };

  try {
    const yearParam = String(annee || '').match(/\b\d{4}\b/)?.[0];
    const yearFilter = yearParam ? `&year=${yearParam}` : '';
    const res = await fetch(`https://api.themoviedb.org/3/search/movie?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(titre)}&language=fr-FR${yearFilter}`);
    if (!res.ok) throw new Error(`TMDB ${res.status}`);
    const json = await res.json();
    const results = Array.isArray(json.results) ? json.results : [];
    const movie = pickTmdbMovieCandidate(results, titre, annee);
    if (!movie) return { ...emptyResult, tmdbLookupStatus: 'missing' };

    let details = {};
    try {
      const detailRes = await fetch(`https://api.themoviedb.org/3/movie/${movie.id}?api_key=${TMDB_API_KEY}&language=fr-FR`);
      if (detailRes.ok) details = await detailRes.json();
    } catch {
      /* L'affiche et l'identifiant restent utilisables sans les détails. */
    }

    return {
      affiche: movie.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : null,
      genre: details.genres?.[0]?.name || "Cinéma",
      tmdbId: movie.id,
      tmdbLookupStatus: movie.poster_path ? 'found' : 'no-poster',
      tmdbDuree: details.runtime
        ? `${Math.floor(details.runtime / 60)}h${String(details.runtime % 60).padStart(2, '0')}`
        : null
    };
  } catch (e) {
    console.error("TMDB Error", e);
  }
  return { ...emptyResult, tmdbLookupStatus: 'error' };
};

// Recherche TMDB après modification manuelle du titre.
// Retourne null si aucun résultat, lève une erreur si le réseau/l'API échoue.
export const searchMovieByTitle = async (titre, annee) => {
  const key = import.meta.env.VITE_TMDB_API_KEY;
  const query = String(titre || '').trim();
  if (!query) return null;
  if (!key) throw new Error('La recherche TMDB est indisponible : clé API absente.');

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);
  try {
    const yearParam = String(annee || '').match(/\b\d{4}\b/)?.[0];
    const yearFilter = yearParam ? `&year=${yearParam}` : '';
    const res = await fetch(
      `https://api.themoviedb.org/3/search/movie?api_key=${key}&query=${encodeURIComponent(query)}&language=fr-FR${yearFilter}`,
      { signal: controller.signal }
    );
    if (!res.ok) throw new Error(`TMDB ${res.status}`);
    const json = await res.json();
    const results = Array.isArray(json.results) ? json.results : [];
    if (results.length === 0) return null;

    const movie = pickTmdbMovieCandidate(results, query, annee);
    if (!movie) return null;

    let details = {};
    try {
      const detailRes = await fetch(
        `https://api.themoviedb.org/3/movie/${movie.id}?api_key=${key}&language=fr-FR`,
        { signal: controller.signal }
      );
      if (detailRes.ok) details = await detailRes.json();
    } catch {
      /* les détails sont facultatifs */
    }

    return {
      tmdbId: movie.id,
      affiche: movie.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : null,
      tmdbLookupStatus: movie.poster_path ? 'found' : 'no-poster',
      genre: details.genres?.[0]?.name || 'Cinéma',
      duree: details.runtime
        ? `${Math.floor(details.runtime / 60)}h${String(details.runtime % 60).padStart(2, '0')}`
        : null,
    };
  } finally {
    clearTimeout(timeoutId);
  }
};

// Recherche multi-résultats pour permettre à l'utilisateur de corriger un mauvais rapprochement TMDB.
export const searchTmdbCandidates = async (titre, annee) => {
  const key = import.meta.env.VITE_TMDB_API_KEY;
  const query = String(titre || '').trim();
  if (!query) return [];
  if (!key) throw new Error('La recherche TMDB est indisponible : clé API absente.');

  const yearParam = String(annee || '').match(/\b\d{4}\b/)?.[0];
  const yearFilter = yearParam ? `&year=${yearParam}` : '';
  const res = await fetch(
    `https://api.themoviedb.org/3/search/movie?api_key=${key}&query=${encodeURIComponent(query)}&language=fr-FR${yearFilter}`,
  );
  if (!res.ok) throw new Error(`TMDB ${res.status}`);
  const json = await res.json();
  const results = Array.isArray(json.results) ? json.results : [];
  return results
    .filter((movie) => !yearParam || movie.release_date?.startsWith(yearParam))
    .sort((a, b) => String(b.release_date || '').localeCompare(String(a.release_date || '')))
    .slice(0, 12)
    .map((movie) => ({
      tmdbId: movie.id,
      titre: movie.title || movie.original_title || 'Film sans titre',
      titreOriginal: movie.original_title || '',
      dateSortie: movie.release_date || '',
      affiche: movie.poster_path ? `https://image.tmdb.org/t/p/w342${movie.poster_path}` : null,
    }));
};

// Début de séance en millisecondes, ou null si date/heure illisible
const getSessionTime = (film) => {
  const d = String(film?.date || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const t = String(film?.heure || '').match(/^(\d{1,2})[:h](\d{2})$/i);
  if (!d || !t) return null;
  return new Date(+d[3], d[2] - 1, +d[1], +t[1], +t[2]).getTime();
};

export const isSessionOver = (film) => {
  const start = getSessionTime(film);
  if (start === null) return true; // illisible : vérification manuelle
  const duration = String(film.duree || '').match(/(\d+)h(\d{2})/);
  const minutes = duration ? +duration[1] * 60 + +duration[2] : 120; // 2 h par défaut
  return Date.now() >= start + minutes * 60000;
};

export const getFilmsANoter = async (token) => {
  try {
    const messageMap = new Map();
    await Promise.all(GMAIL_SCAN_QUERIES.map(async (rawQuery) => {
      const query = encodeURIComponent(rawQuery);
      const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${query}&maxResults=10`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await readGoogleApiResponse(res, 'Impossible de rechercher les e-mails de séances.');
      (data.messages || []).forEach((msg) => messageMap.set(msg.id, msg));
    }));
    const processedIds = getProcessedMessageIds();
    const messages = [...messageMap.values()].filter((msg) => !processedIds.has(msg.id));
    if (!messages.length) return [];

    const notedLabelId = await findNotedLabelId(token).catch(() => null);

    // On prépare la liste des promesses pour traiter les messages en parallèle
    const filmsPromises = messages.map(async (msg) => {
      const mRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const mData = await readGoogleApiResponse(mRes, 'Impossible de lire un e-mail de séance.');

      // Le message est lu directement par ID (pas d'index de recherche) : si UNREAD a disparu, il est déjà traité
      if (!mData.labelIds?.includes('UNREAD') || mData.labelIds.includes(notedLabelId)) return null;

      try {
        const meta = {
          from: extractHeader(mData.payload, "From"),
          subject: extractHeader(mData.payload, "Subject"),
          date: extractHeader(mData.payload, "Date"),
        };

        const htmlParts = findAllEmailParts(mData.payload, 'text/html');
        const plainParts = findAllEmailParts(mData.payload, 'text/plain');
        const htmlData = htmlParts[0] || findEmailPart(mData.payload.parts, 'text/html');
        const plainData = plainParts[0] || findEmailPart(mData.payload.parts, 'text/plain');

        const html = decodeEmailBody(htmlData);
        const plain = decodeEmailBody(plainData);

        // 1. Parsing de base depuis l'email
        const parsed = parseCinemaEmail(html, plain, meta);
        if (!parsed) return null;

        // 2. Récupération simultanée des infos TMDB
        const tmdb = await getMovieDataFromTMDB(parsed.titre?.trim(), parsed.annee);

        // La durée du mail reste disponible comme secours si le titre change
        // avant la sauvegarde et que la nouvelle recherche TMDB échoue.
        let dureeSecours = parsed.duree || "--h--";
        if ((!dureeSecours || dureeSecours === "--h--") && parsed.heure) {
          const finMatch = html.match(/Fin\s+pr[ée]vue\s+[àa]\s+(\d{1,2}[:h]\d{2})/i)
                        || plain.match(/Fin\s+pr[ée]vue\s+[àa]\s+(\d{1,2}[:h]\d{2})/i);

          if (finMatch) {
            const startParts = parsed.heure.replace('h', ':').split(':').map(Number);
            const endParts   = finMatch[1].replace('h', ':').split(':').map(Number);
            const startMin   = startParts[0] * 60 + startParts[1];
            let endMin       = endParts[0] * 60 + endParts[1];

            if (endMin < startMin) endMin += 1440;
            const diff = endMin - startMin - 15;
            if (diff >= 45) {
              dureeSecours = `${Math.floor(diff / 60)}h${String(diff % 60).padStart(2, '0')}`;
            }
          }
        }

        // Priorité à la durée officielle TMDB, puis au calcul depuis l'e-mail.
        const finalDuree = tmdb?.tmdbDuree || dureeSecours;

        return {
          ...parsed,
          ...tmdb,
          duree: finalDuree,
          dureeSecours,
          messageId: msg.id,
          emailSubject: meta.subject,
          emailFrom: meta.from,
          fingerprint: getMessageFingerprint(parsed),
        };
      } catch (err) {
        console.error(`Erreur sur le message ${msg.id}:`, err);
        return null;
      }
    });

    // On attend que tous les mails soient traités
    const results = await Promise.all(filmsPromises);
    const films = results.filter(Boolean);

    // === TRI CHRONOLOGIQUE ===
    films.sort((a, b) => {
      const getTimestamp = (f) => {
        if (!f.date) return 0;
        const p = f.date.split('/');
        const d = new Date(p[2], p[1] - 1, p[0]);
        if (f.heure) {
          const h = f.heure.replace('h', ':').split(':');
          d.setHours(parseInt(h[0]) || 0, parseInt(h[1]) || 0);
        }
        return d.getTime();
      };
      return getTimestamp(a) - getTimestamp(b);
    });

    return films;
  } catch (e) {
    console.error("Erreur globale Fetch API:", e);
    throw e;
  }
};

// ==========================================
// SAUVEGARDE ET HISTORIQUE (Google Sheets)
// ==========================================

export const getHistory = async (token, spreadsheetId) => {
  if (!token || !spreadsheetId) return [];
  try {
    const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${FILMS_RANGE}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (!data.values) return [];

    // On retourne juste l'historique nécessaire
    return data.values.slice(1).map(row => ({ date: row[2] }));
  } catch (e) {
    console.error("Erreur Historique", e);
    return [];
  }
};

const NOTED_LABEL = 'Noté';
const LABELS_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/labels';

const findNotedLabelId = async (token) => {
  const res = await fetch(LABELS_URL, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return null;
  const { labels = [] } = await res.json();
  return labels.find((label) => label.name === NOTED_LABEL)?.id || null;
};

const getOrCreateNotedLabelId = async (token) => {
  const existing = await findNotedLabelId(token);
  if (existing) return existing;
  const res = await fetch(LABELS_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: NOTED_LABEL }),
  });
  return res.ok ? (await res.json()).id : null;
};

const markMessageAsProcessed = async (token, messageId) => {
  if (!token || !messageId) return;
  rememberProcessedMessage(messageId);
  try {
    const labelId = await getOrCreateNotedLabelId(token).catch(() => null);
    const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/modify`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
  removeLabelIds: ['UNREAD'],
  ...(labelId && { addLabelIds: [labelId] }),
})
    });
    if (!res.ok) console.warn(`Impossible de marquer l'e-mail comme lu (${res.status}). Scope gmail.modify manquant ?`);
  } catch (e) {
    console.warn("Sauvegarde OK, mais impossible de marquer l'e-mail comme traité", e);
  }
};

export const getProchainNumeroSeance = async (token, spreadsheetId, annee) => {
  if (!token || !spreadsheetId || !annee) return "...";
  try {
    const history = await getHistory(token, spreadsheetId);
    // On compte combien de films ont la même année dans la colonne Date
    const yearFilms = history.filter(f => f.date && f.date.includes(String(annee)));
    return yearFilms.length + 1;
  } catch (e) {
    return "?";
  }
};

export const saveFilmToSheet = async (token, spreadsheetId, data) => {
  try {
    // USER_ENTERED laisse Sheets interpréter les séparateurs décimaux selon
    // la locale du classeur. L’apostrophe force la dépense en texte et n’est
    // pas affichée dans la cellule : la virgule saisie est ainsi préservée.
    const montantDepense = String(data.depense ?? '0,00').trim().replace('.', ',') || '0,00';
    const depense = `${montantDepense.replace(/\s*€\s*$/, '')} €`;
    const row = [
      data.numeroSeance, data.titre, data.date, data.heure, data.duree, data.langue,
      data.salle, data.siege?.trim() || 'Libre', data.note, data.coupDeCoeur, data.genre,
      `'${depense}`, data.capucine, data.commentaire, data.affiche, data.tmdbId
    ].map((value) => value ?? '');

    // insertDataOption=INSERT_ROWS force l'insertion après la vraie dernière ligne de texte
    const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${FILMS_APPEND_RANGE}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: [row] })
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      const message = payload.error?.message || `Google Sheets a refusé l’écriture (${res.status}).`;
      throw new Error(message);
    }

    // On ne marque l'e-mail comme lu QUE s'il y a un messageId (scan d'e-mail)
    await markMessageAsProcessed(token, data.messageId);

    return { success: true };
  } catch (e) {
    console.error("Erreur de sauvegarde:", e);
    return {
      success: false,
      error: e instanceof Error ? e.message : 'Erreur inconnue pendant la sauvegarde.',
    };
  }
};

export const getFullHistory = async (token, spreadsheetId) => {
  try {
    // On récupère les colonnes A à P
    const response = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${FILMS_RANGE}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      }
    );

    const data = await readGoogleApiResponse(response, 'Impossible de charger le journal des séances.');

    if (!data.values || data.values.length <= 1) {
      return [];
    }

    const lignes = data.values.slice(1);

    // On transforme les lignes brutes du tableau en jolis objets Javascript
    const historique = lignes.map((row, index) => {
      return {
        // Ligne physique de la séance dans DB (en-tête en ligne 1).
        sheetRow: index + 2,
        numero: row[0] || "",
        titre: row[1] || "Film inconnu",
        date: row[2] || "",
        heure: row[3] || "",
        duree: row[4] || "",
        langue: row[5] || "",
        salle: row[6] || "",
        // Une cellule vide signifie que le siège n'a pas été renseigné.
        // « Libre » ne doit être compté que si cette valeur est présente dans la feuille.
        siege: row[7] || "",
        note: row[8] || "",
        coupDeCoeur: row[9] !== undefined && String(row[9]).trim() === "1",
        genre: row[10] || "Cinéma",
        depense: row[11] || "",
        capucine: row[12] !== undefined && String(row[12]).trim() === "1",
        commentaire: row[13] || "",
        affiche: row[14] || null,
        tmdbId: row[15] || null
      };
    });

    // On retourne la liste inversée (du plus récent au plus ancien)
    return historique.reverse();

    return applyCustomPosters(historique.reverse());

  } catch (error) {
    console.error("Erreur lors de la récupération de l'historique :", error);
    throw error;
  }
};

export const updatePosterInSheet = async (token, spreadsheetId, sheetRow, afficheUrl) => {
  if (!token || !spreadsheetId || !Number.isInteger(Number(sheetRow)) || Number(sheetRow) < 2) {
    throw new Error('Cette séance ne peut pas être mise à jour dans le tableur.');
  }
  const range = `DB!O${Number(sheetRow)}`;
  const response = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}?valueInputOption=RAW`,
    {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: [[afficheUrl]] }),
    },
  );
  await readGoogleApiResponse(response, 'Impossible d’enregistrer l’affiche dans le tableur.');
};

export const convertHistoryRatingScaleInSheet = async (token, spreadsheetId, fromScale, toScale) => {
  const sourceScale = Number(fromScale);
  const targetScale = Number(toScale);
  if (![5, 10].includes(sourceScale) || ![5, 10].includes(targetScale) || sourceScale === targetScale) {
    return null;
  }

  const history = await getFullHistory(token, spreadsheetId);
  if (!history.length) return history;

  const factor = targetScale / sourceScale;
  const convertedHistory = history.map((film) => {
    const note = Number(String(film.note ?? '').replace(',', '.'));
    if (!String(film.note ?? '').trim() || !Number.isFinite(note) || note < 0 || note > sourceScale) return film;
    const convertedNote = Math.round(note * factor * 100) / 100;
    return { ...film, note: String(convertedNote) };
  });

  const originalRows = [...history].sort((a, b) => Number(a.sheetRow) - Number(b.sheetRow));
  const rows = [...convertedHistory].sort((a, b) => Number(a.sheetRow) - Number(b.sheetRow));
  const hasChangedNotes = rows.some((film, index) => String(film.note ?? '') !== String(originalRows[index]?.note ?? ''));
  if (!hasChangedNotes) return convertedHistory;

  const firstRow = Number(rows[0]?.sheetRow);
  const lastRow = Number(rows.at(-1)?.sheetRow);
  if (!Number.isInteger(firstRow) || !Number.isInteger(lastRow) || firstRow < 2) {
    throw new Error('Impossible de repérer les lignes de notes dans le tableur.');
  }
  const values = rows.map((film) => [film.note ?? '']);
  const range = `DB!I${firstRow}:I${lastRow}`;
  const response = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ valueInputOption: 'RAW', data: [{ range, values }] }),
    },
  );
  await readGoogleApiResponse(response, 'Impossible de convertir les anciennes notes dans le tableur.');
  return convertedHistory;
};

export const updateTmdbMetadataInSheet = async (token, spreadsheetId, sheetRow, { affiche, tmdbId }) => {
  if (!token || !spreadsheetId || !Number.isInteger(Number(sheetRow)) || Number(sheetRow) < 2) {
    throw new Error('Cette séance ne peut pas être mise à jour dans le tableur.');
  }
  const data = [];
  if (affiche) data.push({ range: `DB!O${Number(sheetRow)}`, values: [[affiche]] });
  if (tmdbId) data.push({ range: `DB!P${Number(sheetRow)}`, values: [[tmdbId]] });
  if (!data.length) return;
  const response = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ valueInputOption: 'RAW', data }),
    },
  );
  await readGoogleApiResponse(response, 'Impossible d’enregistrer les données TMDB dans le tableur.');
};

// Fonction pour récupérer l'affiche d'un ancien film
export const getMissingPosterFromTMDB = async (titre) => {
  const TMDB_KEY = import.meta.env.VITE_TMDB_API_KEY;
  const searchTitle = String(titre || '').trim();
  if (!searchTitle || !TMDB_KEY) return null;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`https://api.themoviedb.org/3/search/movie?api_key=${TMDB_KEY}&query=${encodeURIComponent(searchTitle)}&language=fr-FR`, {
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = await res.json();
    const results = Array.isArray(json.results) ? json.results : [];

    if (results.length > 0) {
      const normalizedTitle = searchTitle.toLocaleLowerCase();
      const exactMatches = results.filter((movie) =>
        [movie.title, movie.original_title]
          .some((candidate) => String(candidate || '').trim().toLocaleLowerCase() === normalizedTitle)
      );

      const candidates = (exactMatches.length > 0 ? exactMatches : results)
        .filter((movie) => movie.poster_path)
        .sort((a, b) => {
          const dateA = a.release_date ? new Date(a.release_date).getTime() : 0;
          const dateB = b.release_date ? new Date(b.release_date).getTime() : 0;
          return dateB - dateA;
        });

      if (candidates[0]) return `https://image.tmdb.org/t/p/w500${candidates[0].poster_path}`;
    }
  } catch (e) {
    console.warn('Recherche TMDB indisponible pour :', searchTitle, e);
  } finally {
    clearTimeout(timeoutId);
  }
  return null;
};

// ==========================================
// CONFIGURATION (Sauvegarde des Préférences)
// ==========================================

// ✅ Sauvegarder les préférences dans l'onglet "Config"
export const savePreferencesToSheet = async (token, spreadsheetId, prefs) => {
  try {
    // Conversion de l'objet de prix en chaîne de texte JSON (si existant)
    const pricingString = prefs.pricing ? JSON.stringify(prefs.pricing) : "";

    // Préférences, thème de couleur et accent Fiertés (A2:G2)
    const range = "Config!A2:G2";
    const values = [[
      prefs.userName || "",
      prefs.userAvatar || "",
      prefs.themeKey || "",
      prefs.ratingScale || "",
      pricingString,
      prefs.accentPalette || 'classic',
      prefs.prideAccentEnabled ? 'true' : 'false'
    ]];

    const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?valueInputOption=RAW`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ values })
    });
    if (!response.ok) {
      throw new Error(`Échec de la sauvegarde des préférences (${response.status}).`);
    }
    return true;
  } catch (error) {
    console.error("Erreur synchro cloud:", error);
    throw error;
  }
};

// ✅ Récupérer les préférences au démarrage
export const getPreferencesFromSheet = async (token, spreadsheetId) => {
  try {
    // Les anciennes feuilles peuvent ne pas encore contenir les colonnes F et G.
    const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Config!A2:G2`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await response.json();

    if (data.values && data.values[0]) {
      const row = data.values[0];
      let pricingObj = null;

      // On tente de retransformer le texte de la colonne E (index 4) en objet
      if (row[4]) {
        try {
          pricingObj = JSON.parse(row[4]);
        } catch (e) {
          console.error("Erreur décodage de l'historique des prix", e);
        }
      }

      return {
        userName: row[0] || null,
        userAvatar: row[1] || null,
        themeKey: row[2] || null,
        ratingScale: row[3] ? parseInt(row[3], 10) : null,
        pricing: pricingObj,
        accentPalette: row[5] || null,
        prideAccentEnabled: row[6] === undefined ? null : String(row[6]).toLowerCase() === 'true',
      };
    }
  } catch (e) {
    console.error("Erreur lecture des préférences :", e);
    return null;
  }
};

export const createAutoSpreadsheet = async (token) => {
    // 1. Création du fichier
    const createRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        properties: { title: "Mon Journal Grand Écran 🍿" }
      })
    });
    const sheet = await createRes.json();
    if (!createRes.ok) throw new Error(sheet.error?.message || `Google Sheets a refusé la création (${createRes.status}).`);
    const spreadsheetId = sheet.spreadsheetId;
    if (!spreadsheetId) throw new Error('Google Sheets n’a pas renvoyé l’identifiant du journal.');

    // 2. Configuration des onglets (DB et Config)
    // On renomme la feuille par défaut en DB pour rester aligné avec les lectures/écritures.
    const configRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requests: [
          { updateSheetProperties: { properties: { sheetId: 0, title: "DB" }, fields: "title" } },
          { addSheet: { properties: { title: "Config" } } },
          // Initialisation des Headers pour DB
          {
            updateCells: {
              range: { sheetId: 0, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 16 },
              rows: [{
                values: [
                  { userEnteredValue: { stringValue: "Séance #" } },
                  { userEnteredValue: { stringValue: "Titre" } },
                  { userEnteredValue: { stringValue: "Date" } },
                  { userEnteredValue: { stringValue: "Heure" } },
                  { userEnteredValue: { stringValue: "Durée" } },
                  { userEnteredValue: { stringValue: "Langue" } },
                  { userEnteredValue: { stringValue: "Salle" } },
                  { userEnteredValue: { stringValue: "Siège" } },
                  { userEnteredValue: { stringValue: "Note" } },
                  { userEnteredValue: { stringValue: "Coup de Coeur" } },
                  { userEnteredValue: { stringValue: "Genre" } },
                  { userEnteredValue: { stringValue: "Dépense" } },
                  { userEnteredValue: { stringValue: "Capucine" } },
                  { userEnteredValue: { stringValue: "Commentaire" } },
                  { userEnteredValue: { stringValue: "Affiche" } },
                  { userEnteredValue: { stringValue: "TMDB ID" } }
                ]
              }],
              fields: "userEnteredValue"
            }
          },
          // Initialisation des Headers pour Config
          {
            updateCells: {
              range: { sheetId: 1, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 7 },
              rows: [{
                values: [
                  { userEnteredValue: { stringValue: "Pseudo" } },
                  { userEnteredValue: { stringValue: "Avatar URL" } },
                  { userEnteredValue: { stringValue: "Thème" } },
                  { userEnteredValue: { stringValue: "Échelle de Note" } },
                  { userEnteredValue: { stringValue: "Historique des Tarifs (JSON)" } },
                  { userEnteredValue: { stringValue: "Thème de couleur" } },
                  { userEnteredValue: { stringValue: "Accent Fiertés" } }
                ]
              }],
              fields: "userEnteredValue"
            }
          }
        ]
      })
    });
    const config = await configRes.json().catch(() => ({}));
    if (!configRes.ok) throw new Error(config.error?.message || `Google Sheets a refusé la configuration du journal (${configRes.status}).`);

    return spreadsheetId;
};

// ==========================================
// TMDB : CASTING & RÉALISATEUR (Avis Express)
// ==========================================
export const getMovieDetailsWithCast = async (tmdbId, titre) => {
  const TMDB_KEY = import.meta.env.VITE_TMDB_API_KEY;
  if (!TMDB_KEY) return null;
  try {
    // 1. On cherche d'abord avec l'ID exact
    if (tmdbId) {
      const detailRes = await fetch(`https://api.themoviedb.org/3/movie/${tmdbId}?api_key=${TMDB_KEY}&language=fr-FR&append_to_response=credits`);
      if (detailRes.ok) return await detailRes.json();
    }
    // 2. Fallback avec le titre
    if (titre) {
      const res = await fetch(`https://api.themoviedb.org/3/search/movie?api_key=${TMDB_KEY}&query=${encodeURIComponent(titre)}&language=fr-FR`);
      const json = await res.json();
      if (json.results?.[0]) {
        const movie = json.results[0];
        const detailRes = await fetch(`https://api.themoviedb.org/3/movie/${movie.id}?api_key=${TMDB_KEY}&language=fr-FR&append_to_response=credits`);
        return await detailRes.json();
      }
    }
  } catch (e) {
    console.error("Erreur TMDB Credits:", e);
  }
  return null;
};

// Réservations futures, que l'e-mail soit lu ou non.
export const getUpcomingSessions = async (token) => {
  if (!token) return [];
  const headers = { Authorization: `Bearer ${token}` };
  const base = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';

  const lists = await Promise.all(GMAIL_SCAN_QUERIES.map(async (scan) => {
    const query = encodeURIComponent(scan.replace(' is:unread', ''));
    const res = await fetch(`${base}?q=${query}&maxResults=20`, { headers });
    const data = await readGoogleApiResponse(res, 'Impossible de rechercher les réservations.');
    return data.messages || [];
  }));
  const ids = [...new Set(lists.flat().map((m) => m.id))];

  const results = await Promise.allSettled(ids.map(async (id) => {
    const res = await fetch(`${base}/${id}`, { headers });
    const { payload } = await readGoogleApiResponse(res, 'Impossible de lire une réservation.');
    const html = decodeEmailBody(findAllEmailParts(payload, 'text/html')[0]);
    const plain = decodeEmailBody(findAllEmailParts(payload, 'text/plain')[0]);
    const parsed = parseCinemaEmail(html, plain, {
      from: extractHeader(payload, 'From'),
      subject: extractHeader(payload, 'Subject'),
    });
    return parsed && getSessionTime(parsed) > Date.now() ? { ...parsed, messageId: id } : null;
  }));

  const unique = new Map();
  results.forEach((r) => r.value && unique.set(getMessageFingerprint(r.value), r.value));
  const upcoming = [...unique.values()].sort((a, b) => getSessionTime(a) - getSessionTime(b));

  return Promise.all(upcoming.map(async (film) => ({
    ...film,
    ...(await getMovieDataFromTMDB(film.titre?.trim())),
  })));
};