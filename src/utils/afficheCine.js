import { getMissingPosterFromTMDB } from '../api';
import { ACCENT_PALETTES, THEME_COLORS } from '../constants';

const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const PLURAL_TIME = { Matin: 'matins', 'Après-midi': 'après-midis', Soirée: 'soirées' };
const DAY_TIME = { Matin: 'matin', 'Après-midi': 'après-midi', Soirée: 'soir' };

export const TRAITS = [
  ['name', 'Prénom'], ['rhythm', 'Jour et horaire'], ['genre', 'Genre'], ['language', 'VO / VF'],
  ['room', 'Salle'], ['seat', 'Fauteuil'], ['rating', 'Note moyenne'], ['duration', 'Durée moyenne'],
];

const bucketOf = (heure) => {
  const match = /^(\d{1,2})[:h]/.exec(String(heure || '').trim());
  if (!match) return null;
  const hour = Number(match[1]);
  return hour < 12 ? 'Matin' : hour < 18 ? 'Après-midi' : hour < 22 ? 'Soirée' : 'Nuit';
};

const tally = (values) => {
  const map = new Map();
  values.forEach((v) => map.set(v, (map.get(v) || 0) + 1));
  return [...map].map(([name, count]) => ({ name, count }));
};

/* Une habitude n'est retenue que si elle est répétée, assez fréquente et sans ex æquo. */
const solid = (rows, total, minShare) => {
  const [first, second] = [...rows].sort((a, b) => b.count - a.count);
  if (!first || first.count < 3 || first.count / total < minShare) return null;
  return second?.count === first.count ? null : first.name;
};

const formatDuration = (mins) => `${Math.floor(mins / 60)} h ${String(Math.round(mins % 60)).padStart(2, '0')}`;
const latest = (film) => film.latestSession?.date?.iso || '';
const byRating = (a, b) => (b.highestRating ?? -1) - (a.highestRating ?? -1) || latest(b).localeCompare(latest(a));

const periodPhrase = (view, label) => {
  const clean = String(label).replace(' (en cours)', '');
  if (view === 'year') return `En ${clean}`;
  if (view === 'month') return `En ${clean.toLowerCase()}`;
  return 'Depuis le début';
};

export function buildPortrait({ summary, scale, dashView, periodLabel, userName }) {
  const { sessions } = summary;
  const days = sessions.map((s) => s.date?.weekday).filter((v) => v !== undefined);
  const times = sessions.map((s) => bucketOf(s.heure)).filter(Boolean);
  const day = solid(tally(days), days.length, 0.25);
  const time = solid(tally(times), times.length, 0.4);
  const genre = solid(summary.genreCounts, sessions.length, 0.2);
  const seat = solid(summary.seatCounts, summary.seatCount, 0.15);
  const room = solid(summary.roomCounts, summary.roomCount, 0.25);
  const duo = day !== null && time
    && sessions.filter((s) => s.date?.weekday === day && bucketOf(s.heure) === time).length >= 3;

  let rhythm = null;
  if (duo) rhythm = time === 'Nuit' ? `Les nuits du ${DAYS[day]}` : `Les ${DAYS[day]}s ${DAY_TIME[time]}`;
  else if (day !== null) rhythm = `Les ${DAYS[day]}s`;
  else if (time) rhythm = time === 'Nuit' ? 'La nuit' : `Les ${PLURAL_TIME[time]}`;

  /* Le plus long et le plus court : à égalité, la séance la plus récente. */
  const byKey = new Map(summary.uniqueFilms.map((f) => [f.key, f]));
  const timed = sessions
    .filter((s) => s.durationMinutes > 0 && byKey.has(s.movieKey))
    .sort((a, b) => (b.date?.iso || '').localeCompare(a.date?.iso || ''));
  const pickBy = (better) => timed.reduce((best, s) => (!best || better(s.durationMinutes, best.durationMinutes) ? s : best), null);
  const side = (session, label) => session && { label, film: byKey.get(session.movieKey), value: formatDuration(session.durationMinutes) };
  const longest = side(pickBy((a, b) => a > b), 'Le plus long');
  let shortest = side(pickBy((a, b) => a < b), 'Le plus court');
  if (shortest?.film.key === longest?.film.key) shortest = null;

  /* Coup de cœur : choix possibles, puis choix par défaut (meilleure note, puis plus récent). */
  const threshold = scale === 10 ? 9 : 4.5;
  const candidates = summary.uniqueFilms
    .filter((f) => f.anyFavorite || (f.highestRating ?? -1) >= threshold)
    .sort((a, b) => Number(b.anyFavorite) - Number(a.anyFavorite) || byRating(a, b));
  const pool = candidates.length ? candidates : [...summary.uniqueFilms].sort(byRating).slice(0, 1);
  const onSides = [longest?.film.key, shortest?.film.key];
  const defaultHero = pool.find((f) => !onSides.includes(f.key)) || pool[0] || null;

  const vo = summary.voPercent;
  const values = {
    genre,
    language: vo === null ? null : vo >= 20 ? `VO ${vo} %` : `VF ${100 - vo} %`,
    room: room && (/^salle\b/i.test(room) ? room : `Salle ${room}`),
    seat: seat === 'Libre' ? 'Placement libre' : seat,
    rating: summary.averageRating === null ? null : `${summary.averageRating.toFixed(1).replace('.', ',')} / ${scale}`,
    duration: summary.averageDurationMinutes && formatDuration(summary.averageDurationMinutes),
  };
  const count = summary.sessionCount;

  return {
    name: userName || '', rhythm, genre, values, longest, shortest, candidates: pool, defaultHero,
    subtitle: `${periodPhrase(dashView, periodLabel)}, une aventure en ${count} séance${count > 1 ? 's' : ''}`,
  };
}

/* ── Couleurs : le canvas reprend le thème et l'accent de l'application. ── */
const mix = (a, b, ratio) => {
  const parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const other = parts(b);
  return `rgb(${parts(a).map((v, i) => Math.round(v * ratio + other[i] * (1 - ratio))).join(',')})`;
};

export function readAppTheme(element) {
  const style = getComputedStyle(element);
  const accent = style.getPropertyValue('--theme-accent').trim().toLowerCase();
  const text = style.getPropertyValue('--theme-text').trim().toLowerCase();
  const palette = Object.values(ACCENT_PALETTES)
    .find((p) => [p.dark, p.light].some((c) => c.toLowerCase() === accent)) || ACCENT_PALETTES.classic;
  return { mode: text === THEME_COLORS.light.text.toLowerCase() ? 'light' : 'dark', palette: palette.key };
}

const colorsFor = (mode, paletteKey) => {
  const theme = THEME_COLORS[mode];
  const palette = ACCENT_PALETTES[paletteKey] || ACCENT_PALETTES.classic;
  return { bg: mix(theme.bg, palette[`${mode}Tint`], 0.95), ink: theme.text, accent: palette[mode] };
};

/* ── Images ── */
const cache = new Map();
const loadImage = (url) => new Promise((resolve) => {
  if (!url) return resolve(null);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = url.includes('image.tmdb.org') ? `${url}?export` : url;
});

const posterFor = (film) => {
  if (!film) return Promise.resolve(null);
  if (!cache.has(film.key)) {
    cache.set(film.key, (async () => {
      const own = /^(https?:|data:|\/)/.test(film.poster || '') ? film.poster : null;
      const url = own || await getMissingPosterFromTMDB(film.title).catch(() => null);
      const img = await loadImage(url);
      if (!img) cache.delete(film.key);
      return img;
    })());
  }
  return cache.get(film.key);
};

/* Affiche découpée en billet : coins hauts arrondis, quarts de cercle et crénelage. */
const ticket = (img, title, w) => {
  const h = Math.round(w * 1.5);
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d');
  const r = w * 0.045;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.arcTo(0, 0, w, 0, r);
  ctx.arcTo(w, 0, w, h, r);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#4a3a30';
  ctx.fillRect(0, 0, w, h);
  if (img) {
    const k = Math.max(w / img.width, h / img.height);
    ctx.drawImage(img, (w - img.width * k) / 2, (h - img.height * k) / 2, img.width * k, img.height * k);
  } else {
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = `600 ${Math.round(w * 0.08)}px Outfit, sans-serif`;
    ctx.fillText(title, w / 2, h / 2, w - 30);
  }
  ctx.restore();
  ctx.globalCompositeOperation = 'destination-out';
  const notch = w * 0.08;
  [0, w].forEach((x) => { ctx.beginPath(); ctx.arc(x, h, notch, 0, Math.PI * 2); ctx.fill(); });
  const step = w * 0.052;
  for (let x = notch + step / 2; x < w - notch - step / 2; x += step) ctx.fillRect(x, h - w * 0.018, step * 0.57, w * 0.02);
  return canvas;
};

const wrap = (ctx, text, width) => text.split(' ').reduce((lines, word) => {
  const next = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
  if (lines.length && ctx.measureText(next).width <= width) lines[lines.length - 1] = next;
  else lines.push(word);
  return lines;
}, []);

/* Renvoie l'image et les zones des affiches (pour les rendre touchables dans l'app). */
export async function renderAffiche({ portrait, hero, hidden, format, mode, palette }) {
  await Promise.all([
    document.fonts.load('italic 80px galinoy'),
    document.fonts.load('400 30px Outfit'),
    document.fonts.load('600 30px Outfit'),
  ]).catch(() => {});

  const { longest, shortest } = portrait;
  const [heroImg, longImg, shortImg] = await Promise.all([hero, longest?.film, shortest?.film].map(posterFor));

  const story = format === 'story';
  const W = 1080;
  const H = story ? 1920 : 1350;
  const color = colorsFor(mode, palette);
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color.bg;
  ctx.fillRect(0, 0, W, H);

  const write = (value, x, y, font, { fill = color.ink, alpha = 1, max = W - 140 } = {}) => {
    ctx.font = font; ctx.fillStyle = fill; ctx.globalAlpha = alpha; ctx.textAlign = 'center';
    ctx.fillText(value, x, y, max);
    ctx.globalAlpha = 1;
  };
  const show = (id) => !hidden.includes(id);

  /* En-tête */
  let y = story ? 120 : 48;
  if (show('name') && portrait.name) {
    y += 30;
    write(`${portrait.name} dans`, W / 2, y, '600 32px Outfit, sans-serif');
  }
  const title = (show('rhythm') && portrait.rhythm)
    || (show('genre') && portrait.genre && `${portrait.genre}, ton refuge`)
    || 'Ton cinéma';
  const size = story ? 132 : 96;
  const titleFont = `italic ${size}px galinoy, serif`;
  ctx.font = titleFont;
  wrap(ctx, title, W - 140).forEach((line) => { y += size * 0.94; write(line, W / 2, y, titleFont); });
  y += story ? 68 : 52;
  write(portrait.subtitle, W / 2, y, '600 32px Outfit, sans-serif', { fill: color.accent });
  const top = y + (story ? 55 : 30);

  /* Générique, ancré en bas */
  const credits = [
    ['seat', 'Fauteuil'], ['room', 'Salle'], ['genre', 'Genre'],
    ['language', 'Version'], ['rating', 'Note moyenne'], ['duration', 'Durée moyenne'],
  ].filter(([id]) => show(id) && portrait.values[id]);
  const rows = Math.ceil(credits.length / 3);
  const rowH = story ? 104 : 84;
  const signatureY = H - (story ? 80 : 34);
  const creditsH = rows ? rows * rowH + (story ? 44 : 20) : 0;
  const creditsTop = signatureY - (story ? 70 : 50) - creditsH;

  if (rows) {
    ctx.strokeStyle = color.accent; ctx.lineWidth = 3; ctx.setLineDash([14, 12]);
    [creditsTop, creditsTop + creditsH].forEach((lineY) => {
      ctx.beginPath(); ctx.moveTo(72, lineY); ctx.lineTo(W - 72, lineY); ctx.stroke();
    });
    ctx.setLineDash([]);
    credits.forEach(([id, label], i) => {
      const row = Math.floor(i / 3);
      const inRow = Math.min(3, credits.length - row * 3);
      const cell = (W - 144) / inRow;
      const x = 72 + cell * ((i % 3) + 0.5);
      const base = creditsTop + (story ? 22 : 10) + row * rowH;
      write(label, x, base + 30, '400 26px Outfit, sans-serif', { alpha: 0.72, max: cell - 16 });
      write(portrait.values[id], x, base + 72, '600 40px Outfit, sans-serif', { max: cell - 16 });
    });
  }
  write('Grand Écran', W / 2, signatureY, 'italic 42px galinoy, serif');

  /* Affiches : coup de cœur au centre, extrêmes sur les côtés, comme l'ouverture du Bilan. */
  const captionH = 58;
  const available = creditsTop - top - captionH - 20;
  const heroW = Math.round(Math.min(story ? 560 : 440, available / 1.5));
  const heroH = heroW * 1.5;
  const heroX = (W - heroW) / 2;
  const heroY = top + Math.max(0, (available - heroH) / 2);
  const sideW = Math.round(heroW * 0.72);
  const overlap = heroW * 0.17;
  const spots = [];

  const place = (film, img, x, py, w, angle) => {
    ctx.save();
    ctx.translate(x + w / 2, py + w * 0.75);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 14;
    ctx.drawImage(ticket(img, film.title, w), -w / 2, -w * 0.75);
    ctx.restore();
    const left = Math.max(0, x);
    spots.push({ film, x: left / W, y: py / H, w: (Math.min(W, x + w) - left) / W, h: (w * 1.5) / H });
  };

  [[longest, longImg, -1], [shortest, shortImg, 1]].forEach(([item, img, dir]) => {
    if (!item) return;
    const x = dir < 0 ? heroX - sideW + overlap : heroX + heroW - overlap;
    const py = heroY + heroH - sideW * 1.5 - 96;
    place(item.film, img, x, py, sideW, dir * 6);
    /* Légendes dans la marge, à côté du coup de cœur : il ne les masque jamais. */
    const cx = dir < 0 ? heroX / 2 : W - heroX / 2;
    const max = heroX - 24;
    write(item.label, cx, py + sideW * 1.5 + 50, '400 26px Outfit, sans-serif', { max });
    write(item.value, cx, py + sideW * 1.5 + 94, 'italic 44px galinoy, serif', { fill: color.accent, max });
  });

  if (hero) {
    place(hero, heroImg, heroX, heroY, heroW, 0);
    const kind = hero.anyFavorite ? 'Coup de cœur' : 'Meilleure note';
    write(`${kind} : ${hero.title}`, W / 2, heroY + heroH + 46, '600 28px Outfit, sans-serif', { max: W - 160 });
  }

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('export'))), 'image/png');
  });
  return { blob, spots };
}