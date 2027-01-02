/* Carrousel « carnet de collectionneur » 4:5 pour le récap mensuel. */
import { mix, sans, serif } from '../seance/storyBillet';

export const W = 1080;
export const H = 1350;
const LINE = 80;                  // interligne du carnet
const base = (k) => k * LINE - 3; // ligne de base posée sur le k-ième trait
const INK = '#1b1917';
const RED = '#d24a32';
const PAPER = '#eeefe6';
const MARGIN_X = 133;
const FALLBACK = [74, 58, 48];

const CAPUCINE_BORDEAUX = '#7e1d1d';
const STICKER_EDGE = '#bab8b0'; // filet de découpe (pas d'ombre : collé à plat)
// Fleur seule (fond transparent), extraite de la maquette : aucun souci de CORS.
export const CAPUCINE_LOGO_URL = 'data:image/png;base64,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';

const hand = (s) => `600 ${s}px Caveat, cursive`;
const typed = (s, w = 400) => `${w} ${s}px "Courier Prime", Courier, monospace`;
const rounded = (s, w = 500) => `${w} ${s}px Outfit, Quicksand, sans-serif`;
const pillTyped = (s, w = 800) => `${w} ${s}px Outfit, "Courier Prime", Courier, monospace`;
const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

/* Charge la fleur Capucines sans jamais bloquer le rendu. */
export function loadCapucineLogo(url = CAPUCINE_LOGO_URL) {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/* ───────────────────────────────────────────────────────────────────────────
 * HELPERS STATS (alignés sur statsEngine.js, sans toucher au reste du layout)
 * ─────────────────────────────────────────────────────────────────────────── */
function isTruthyTag(val) {
  if (val === true || val === 1) return true;
  if (typeof val === 'string') {
    const n = val
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();
    return ['1', 'true', 'oui', 'yes', 'capucine', 'capucines'].includes(n);
  }
  return false;
}

function getDayOfMonth(film) {
  if (!film) return null;
  if (film.date && typeof film.date === 'object' && Number.isFinite(film.date.day)) {
    return film.date.day;
  }
  const raw = String(film.date ?? film.watchedOn ?? '').trim();
  let match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);
  if (match) return Number(match[1]);
  match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (match) return Number(match[3]);
  return null;
}

function resolveStats(data = {}) {
  const stats = data.stats || {};
  const filmsWithImg = data.filmsWithImg || [];

  const totalFilms = stats.totalFilms ?? stats.sessionCount ?? filmsWithImg.length ?? 0;
  const uniqueFilms = stats.uniqueFilms ?? stats.uniqueFilmCount ?? null;
  const totalDuration = stats.totalDuration ?? stats.totalMinutes ?? 0;
  const averageDurationMinutes =
    stats.averageDurationMinutes ?? (totalFilms ? Math.round(totalDuration / totalFilms) : 0);

  const voPercentage = stats.voPercentage ?? stats.voPercent ?? null;
  const voCount = stats.voCount ?? null;

  const avgRating = stats.avgRating ?? stats.averageRating ?? null;
  const ratedCount = stats.ratedCount ?? stats.ratedSessionCount ?? 0;
  const ratingScale = Number(data.scale ?? stats.ratingScale) === 10 ? 10 : 5;

  const favoriteCinema =
    (typeof stats.favoriteCinema === 'string' ? stats.favoriteCinema : null) ||
    (typeof stats.topRoom === 'string' ? stats.topRoom : stats.topRoom?.name) ||
    null;
  const favoriteCinemaCount = stats.favoriteCinemaCount ?? stats.topRoom?.count ?? null;
  const favoriteSeat =
    (typeof stats.favoriteSeat === 'string' ? stats.favoriteSeat : stats.favoriteSeat?.name) ||
    null;

  const capucinesCount =
    data.capucinesCount ??
    stats.capucineCount ??
    filmsWithImg.filter((item) =>
      isTruthyTag(item.film?.capucine ?? item.film?.capucines ?? item.film?.isCapucines)
    ).length;

  return {
    totalFilms,
    uniqueFilms,
    totalDuration,
    averageDurationMinutes,
    voPercentage,
    voCount,
    avgRating,
    ratedCount,
    ratingScale,
    favoriteCinema,
    favoriteCinemaCount,
    favoriteSeat,
    capucinesCount,
  };
}

/* ───────────────────────────────────────────────────────────────────────────
 * PRIMITIVES CARNET (alignées sur reviewCanvas.js)
 * ─────────────────────────────────────────────────────────────────────────── */
function notebook(side = 'left') {
  const canvas = canvasOf(W, H);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#b9cbd0';
  for (let y = LINE; y < H; y += LINE) ctx.fillRect(0, y - 3, W, 3);
  ctx.fillStyle = '#dc9b92';
  ctx.fillRect(MARGIN_X, 0, 3, H);
  // Perforations côté reliure : à gauche puis à droite.
  ctx.fillStyle = '#242220';
  const holeX = side === 'right' ? W - 33 : 33;
  for (let y = 137; y < H; y += 240) {
    ctx.beginPath();
    ctx.arc(holeX, y, 17, 0, Math.PI * 2);
    ctx.fill();
  }
  return [canvas, ctx];
}

function write(ctx, text, x, y, font, { color = INK, align = 'left', max } = {}) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(String(text ?? ''), x, y, max);
}

function fit(ctx, text, font, size, min, max) {
  let s = size;
  ctx.font = font(s);
  while (s > min && ctx.measureText(String(text ?? '')).width > max) {
    s -= 2;
    ctx.font = font(s);
  }
}

function tilted(ctx, x, y, w, h, deg, draw) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.translate(-w / 2, -h / 2);
  draw();
  ctx.restore();
}

function shadow(ctx, blur = 24, offset = 12, alpha = 0.28) {
  ctx.shadowColor = `rgba(0,0,0,${alpha})`;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetY = offset;
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function cover(ctx, img, x, y, w, h) {
  const k = Math.max(w / img.width, h / img.height);
  ctx.drawImage(img, (img.width - w / k) / 2, (img.height - h / k) / 2, w / k, h / k, x, y, w, h);
}

function tape(ctx, x, y, w, deg) {
  tilted(ctx, x - w / 2, y - 22, w, 44, deg, () => {
    ctx.fillStyle = 'rgba(226,212,160,.82)';
    ctx.fillRect(0, 0, w, 44);
  });
}

function stamp(ctx, text, x, y, deg = -6) {
  tilted(ctx, x, y, 270, 84, deg, () => {
    ctx.strokeStyle = RED;
    ctx.lineWidth = 5;
    roundedRect(ctx, 4, 4, 262, 76, 12);
    ctx.stroke();
    fit(ctx, text, (s) => typed(s, 700), 30, 18, 232);
    write(ctx, text, 135, 52, ctx.font, { color: RED, align: 'center', max: 232 });
  });
}

/* Double ellipse tracée à main levée au stylo rouge (piste C). */
function penCircle(ctx, cx, cy, rx, ry, deg = -5) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.strokeStyle = RED;
  ctx.lineCap = 'round';
  const loops = [
    { ox: 0, oy: 0, sx: 1, sy: 1, lw: 5.5, alpha: 0.92, start: -0.25, end: Math.PI * 2 + 0.18 },
    { ox: 6, oy: -4, sx: 0.97, sy: 1.05, lw: 3.2, alpha: 0.72, start: 0.55, end: Math.PI * 2 + 0.95 },
  ];
  loops.forEach(({ ox, oy, sx, sy, lw, alpha, start, end }) => {
    ctx.beginPath();
    ctx.globalAlpha = alpha;
    ctx.lineWidth = lw;
    const steps = 48;
    for (let i = 0; i <= steps; i += 1) {
      const t = start + ((end - start) * i) / steps;
      const wobble = 1 + Math.sin(t * 5 + ox) * 0.025 + Math.cos(t * 3 - oy) * 0.02;
      const px = ox + Math.cos(t) * rx * sx * wobble;
      const py = oy + Math.sin(t) * ry * sy * wobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  });
  ctx.restore();
}

function polaroid(ctx, { img, caption }, x, y, w, deg) {
  const side = w * 0.055;
  const top = w * 0.065;
  const size = w - side * 2;
  const h = w * 1.2;
  tilted(ctx, x, y, w, h, deg, () => {
    shadow(ctx, 28, 14);
    ctx.fillStyle = '#fbf9f4';
    ctx.fillRect(0, 0, w, h);
    ctx.shadowColor = 'transparent';
    if (img) {
      cover(ctx, img, side, top, size, size);
    } else {
      ctx.fillStyle = '#d7d3c8';
      ctx.fillRect(side, top, size, size);
    }
    ctx.strokeStyle = 'rgba(0,0,0,.18)';
    ctx.lineWidth = 2;
    ctx.strokeRect(side, top, size, size);
    if (caption) {
      fit(ctx, caption, hand, Math.max(36, w * 0.11), 24, size);
      write(ctx, caption, w / 2, top + size + (h - top - size) * 0.64, ctx.font, { align: 'center', max: size });
    }
  });
}

function flow(ctx, text, widthOf, first, last) {
  const rows = [];
  let k = first;
  let fits = true;
  String(text || '').split('\n').forEach((part) => {
    let row = '';
    part.split(/\s+/).filter(Boolean).forEach((word) => {
      const next = row ? `${row} ${word}` : word;
      if (row && ctx.measureText(next).width > widthOf(k)) {
        rows.push([row, k]);
        k += 1;
        row = word;
      } else {
        row = next;
      }
    });
    if (row) rows.push([row, k]);
    k += 1;
  });
  if (rows.some(([, line]) => line > last)) fits = false;
  return { rows: rows.filter(([, line]) => line <= last), fits };
}

/* Billet sans talon : ticket papier fin sans bordure ni biseau, quarts de cercle
 * réduits de 40 % dans les coins inférieurs et crénelage bas réduit de 60 %. */
function posterTicket(img, w, h, title = '') {
  const c = canvasOf(w, h);
  const ctx = c.getContext('2d');
  const rTop = Math.max(8, Math.round(w * 0.06));
  const cornerCut = Math.max(9, Math.round(w * 0.14 * 0.6));
  const toothH = Math.max(3, Math.round(Math.max(7, Math.round(h * 0.032)) * 0.4));
  const step = Math.max(12, (w - cornerCut * 2) / 9);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, rTop);
  ctx.arcTo(0, 0, rTop, 0, rTop);
  ctx.lineTo(w - rTop, 0);
  ctx.arcTo(w, 0, w, rTop, rTop);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.clip();
  if (img) {
    cover(ctx, img, 0, 0, w, h);
  } else {
    ctx.fillStyle = mix(FALLBACK, [245, 241, 232], 0.5);
    ctx.fillRect(0, 0, w, h);
    fit(ctx, title || 'Film', (s) => serif(s), 26, 14, w - 20);
    write(ctx, title || 'Film', w / 2, h / 2, ctx.font, { color: '#fff', align: 'center', max: w - 20 });
  }
  ctx.restore();
  // Découpe talon : quarts de cercle réduits en bas + créneaux discrets sur tout le bord bas.
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.arc(0, h, cornerCut, -Math.PI / 2, 0);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, h);
  ctx.arc(w, h, cornerCut, Math.PI, (Math.PI * 3) / 2);
  ctx.closePath();
  ctx.fill();
  for (let x = cornerCut; x < w - cornerCut - 2; x += step) {
    const tw = Math.min(step * 0.58, w - cornerCut - x);
    ctx.fillRect(x, h - toothH, tw, toothH);
  }
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

/* Jitter déterministe dans [-1, 1] pour garder un rendu naturel et stable. */
function seededJitter(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

function drawVinylSheen(ctx, w, h, pad = 0) {
  const sheen = ctx.createLinearGradient(-w * 0.4, -h * 0.6, w * 1.1, h * 1.2);
  sheen.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(0.36, 'rgba(255, 255, 255, 0.04)');
  sheen.addColorStop(0.48, 'rgba(255, 255, 255, 0.28)');
  sheen.addColorStop(0.56, 'rgba(255, 255, 255, 0.06)');
  sheen.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(-pad, -pad, w + pad * 2, h + pad * 2);
}

/* ───────────────────────────────────────────────────────────────────────────
 * STICKERS CAPUCINES (cut-out plastifié, collé à plat, pose imparfaite)
 * ─────────────────────────────────────────────────────────────────────────── */
/* Anneau bordeaux + fleur, sur pastille blanche. */
function drawEmblem(ctx, cx, cy, discR, ringR, ringW, logo) {
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(cx, cy, discR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = CAPUCINE_BORDEAUX;
  ctx.lineWidth = ringW;
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
  ctx.stroke();
  if (logo?.naturalWidth || logo?.width) {
    const lw = logo.naturalWidth || logo.width;
    const lh = logo.naturalHeight || logo.height;
    const k = (ringR * 1.45) / Math.max(lw, lh);
    ctx.drawImage(logo, cx - (lw * k) / 2, cy - (lh * k) / 2, lw * k, lh * k);
  }
}

/* Glyphes centrés sur un arc supérieur (ordre : contour blanc puis encre). */
function arcGlyphs(ctx, text, radius, start, end, draw) {
  const chars = Array.from(text);
  const widths = chars.map((c) => ctx.measureText(c).width);
  const ratio = (end - start) / widths.reduce((a, b) => a + b, 0);
  let angle = start;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  chars.forEach((c, i) => {
    const step = widths[i] * ratio;
    ctx.save();
    ctx.rotate(angle + step / 2 + Math.PI / 2);
    draw(c, 0, -radius);
    ctx.restore();
    angle += step;
  });
}

/* Coin écorné : la calotte au-delà de la corde est rabattue vers l'intérieur. */
function dogEar(ctx, cx, cy, r, angle, depth) {
  const half = Math.acos((r - depth) / r);
  const cap = () => {
    ctx.beginPath();
    ctx.arc(0, 0, r + 1.5, -half, half);
    ctx.closePath();
  };
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'destination-out';
  cap();
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.translate(2 * (r - depth), 0);
  ctx.scale(-1, 1);
  cap();
  ctx.fillStyle = '#e4dfd2';
  ctx.fill();
  ctx.strokeStyle = 'rgba(27,25,23,.28)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

/* Assemble le sticker hors écran (filet, plastique, défaut) puis le colle.
 * (x, y) = position sur la page du point (ax, ay) du sticker. */
function pasteSticker(ctx, { x, y, w, h, ax, ay, scale, deg, seed, ear, draw }) {
  const res = 2; // suréchantillonnage pour des bords nets
  const pad = 6;
  const art = canvasOf(Math.ceil((w + pad * 2) * res), Math.ceil((h + pad * 2) * res));
  const a = art.getContext('2d');
  a.scale(res, res);
  a.translate(pad, pad);
  draw(a);

  const fault = seededJitter(seed * 13.1 + 7.9);
  const misplaced = fault > 0.55;

  // Plastification : voile froid + bande de reflet, uniquement sur le sticker.
  a.globalCompositeOperation = 'source-atop';
  const gloss = a.createLinearGradient(0, 0, w * 0.75, h * 1.1);
  gloss.addColorStop(0, 'rgba(110,125,145,.10)');
  gloss.addColorStop(0.34, 'rgba(255,255,255,0)');
  gloss.addColorStop(0.47, 'rgba(255,255,255,.42)');
  gloss.addColorStop(0.56, 'rgba(255,255,255,.04)');
  gloss.addColorStop(1, 'rgba(110,125,145,.14)');
  a.fillStyle = gloss;
  a.fillRect(-pad, -pad, w + pad * 2, h + pad * 2);
  if (fault < -0.15 && fault >= -0.55) { // léger pli
    const px = w * (0.55 + seededJitter(seed * 2.3) * 0.2);
    [['rgba(27,25,23,.16)', 0], ['rgba(255,255,255,.85)', 2.2]].forEach(([color, off]) => {
      a.strokeStyle = color;
      a.lineWidth = 2;
      a.beginPath();
      a.moveTo(px + off + h * 0.18, -pad);
      a.lineTo(px + off - h * 0.18, h + pad);
      a.stroke();
    });
  }
  a.globalCompositeOperation = 'source-over';
  if (fault < -0.55) dogEar(a, ear.cx, ear.cy, ear.r, ear.angle, ear.depth);

  // Filet de découpe : silhouette grise décalée sous le sticker.
  const edge = canvasOf(art.width, art.height);
  const e = edge.getContext('2d');
  e.drawImage(art, 0, 0);
  e.globalCompositeOperation = 'source-in';
  e.fillStyle = STICKER_EDGE;
  e.fillRect(0, 0, edge.width, edge.height);

  const jitter = misplaced ? 10 : 3;
  const rot = deg + seededJitter(seed * 5.9 + 2.7) * (misplaced ? 10 : 3);
  ctx.save();
  ctx.translate(
    x + seededJitter(seed * 3.7 + 1.3) * jitter,
    y + seededJitter(seed * 8.1 + 4.1) * jitter * 0.6,
  );
  ctx.rotate((rot * Math.PI) / 180);
  ctx.scale(scale / res, scale / res);
  const ox = -(ax + pad) * res;
  const oy = -(ay + pad) * res;
  for (let i = 0; i < 8; i += 1) {
    const t = (i * Math.PI) / 4;
    ctx.drawImage(edge, ox + Math.cos(t) * res * 1.1, oy + Math.sin(t) * res * 1.1);
  }
  ctx.drawImage(art, ox, oy);
  ctx.restore();
}

/* Sticker rond : (x, y) = centre de la fleur. */
function drawCapucinesSticker(ctx, x, y, scale, logo, year, seed) {
  const c = 138; // centre de l'emblème dans le repère de la maquette
  pasteSticker(ctx, {
    x, y, scale, seed, deg: -2,
    w: c * 2, h: c * 2, ax: c, ay: c,
    ear: { cx: c, cy: c, r: 110, angle: Math.PI / 4, depth: 13 },
    draw: (a) => {
      const title = 'capucines du cinéma français';
      const start = (176 * Math.PI) / 180;
      const end = (365 * Math.PI) / 180;
      a.font = rounded(25);
      a.font = rounded((25 * 105 * (end - start)) / a.measureText(title).width);
      a.lineJoin = 'round';
      a.lineCap = 'round';
      a.strokeStyle = '#fff';
      a.lineWidth = 22;
      a.fillStyle = '#fff';
      a.beginPath();
      a.arc(c, c, 110, 0, Math.PI * 2);
      a.fill();
      a.save();
      a.translate(c, c);
      arcGlyphs(a, title, 105, start, end, (ch, px, py) => a.strokeText(ch, px, py));
      a.restore();
      const titleFont = a.font;
      a.textAlign = 'center';
      a.font = rounded(31);
      a.strokeText(year, c, c + 122);
      drawEmblem(a, c, c, 106, 93, 5, logo);
      a.fillStyle = CAPUCINE_BORDEAUX;
      a.font = titleFont;
      a.save();
      a.translate(c, c);
      arcGlyphs(a, title, 105, start, end, (ch, px, py) => a.fillText(ch, px, py));
      a.restore();
      write(a, year, c, c + 122, rounded(31), { color: CAPUCINE_BORDEAUX, align: 'center' });
    },
  });
}

/* Sticker horizontal : (x, y) = bord gauche, centre vertical. */
function drawCapucinesTag(ctx, x, y, scale, logo, seed) {
  ctx.font = rounded(42);
  const textW = ctx.measureText('capucine').width;
  const w = 86 + textW + 12;
  pasteSticker(ctx, {
    x, y, scale, seed, deg: 1.5,
    w, h: 78, ax: 0, ay: 39,
    ear: { cx: 39, cy: 39, r: 39, angle: (-3 * Math.PI) / 4, depth: 7 },
    draw: (a) => {
      a.font = rounded(42);
      a.textAlign = 'left';
      a.lineJoin = 'round';
      a.lineCap = 'round';
      a.strokeStyle = '#fff';
      a.lineWidth = 19;
      a.strokeText('capucine', 86, 49);
      a.fillStyle = '#fff';
      a.fillRect(60, 23, textW + 26, 30);
      drawEmblem(a, 39, 39, 39, 32, 2, logo);
      write(a, 'capucine', 86, 49, rounded(42), { color: CAPUCINE_BORDEAUX });
    },
  });
}

/* ───────────────────────────────────────────────────────────────────────────
 * ARCHÉTYPES & TEXTES (ton drôle, familier et bienveillant)
 * ─────────────────────────────────────────────────────────────────────────── */
const ARCHETYPES = {
  Drame: {
    high: { name: 'Le Sensible assumé', desc: 'Tu vas au ciné pour sentir des trucs, pas pour te reposer. Et franchement, respect.' },
    mid: { name: 'Le Lucide tendre', desc: 'Tu sais reconnaître une belle scène même quand le film te résiste un peu.' },
    low: { name: 'Le Sceptique curieux', desc: 'Tu as tendu l’autre joue émotionnelle. Le mois prochain sera plus doux.' },
  },
  Thriller: {
    high: { name: 'L’Accro à la tension', desc: 'Ton rythme cardiaque n’a jamais vraiment eu de pause ce mois-ci.' },
    mid: { name: 'L’Enquêteur du dimanche', desc: 'Tu as deviné deux twists sur trois, et le dernier t’a bien eu.' },
    low: { name: 'Le Dur à piéger', desc: 'Trop de promesses, pas assez de sueurs froides. On passe au niveau supérieur.' },
  },
  Comédie: {
    high: { name: 'Le Bon public (et fier)', desc: 'Rire en salle avec des inconnus, ça reste la meilleure thérapie.' },
    mid: { name: 'Le Sourire en coin', desc: 'Pas toujours hilare, mais clairement de bonne humeur à la sortie.' },
    low: { name: 'Le Public exigeant', desc: 'Tu ne ris pas sur commande. Il faudra une vraie pépite pour te décrocher.' },
  },
  default: {
    high: { name: 'L’Éclectique heureux', desc: 'Aucun genre ne t’enferme et presque tout t’a fait vibrer.' },
    mid: { name: 'Le Voyageur de salle', desc: 'Tu picoreras sans carte : quelques belles surprises, quelques détours.' },
    low: { name: 'L’Explorateur prudent', desc: 'Un mois de repérage avant la prochaine grosse claque.' },
  },
};

function getArchetype(genre, rating, scale = 5) {
  const ratio = scale > 0 ? rating / scale : 0;
  const bucket = ratio >= 0.72 ? 'high' : ratio >= 0.48 ? 'mid' : 'low';
  return (ARCHETYPES[genre] || ARCHETYPES.default)[bucket];
}

function autoPunchline(data) {
  const n = data.totalFilms || 0;
  if (n >= 15) return 'Oui, on peut officiellement parler de résidence secondaire.';
  if (n >= 10) return 'Un bon rythme de croisière, zéro culpabilité.';
  if (n >= 5) return 'Peu de déchets, juste ce qu’il faut de salle noire.';
  return 'Petit mois en volume, mais le carnet reste ouvert.';
}

/* ───────────────────────────────────────────────────────────────────────────
 * PAGES DU CARROUSEL
 * ─────────────────────────────────────────────────────────────────────────── */
function coverPage(data, side) {
  const { monthLabel, stats, heroType, heroNote, filmsWithImg } = data;
  const s = resolveStats(data);
  const [canvas, ctx] = notebook(side);
  const galinoy = (sz) => `600 ${sz}px Galinoy, Caveat, cursive`;
  write(ctx, 'mon carnet ciné', 167, base(1), galinoy(44), { color: RED });
  stamp(ctx, monthLabel.toUpperCase(), W - 330, 56, 5);
  const ordered = [...filmsWithImg.slice(0, 20)].reverse();
  const count = ordered.length;
  const areaLeft = side === 'left' ? 54 : 44;
  const areaRight = side === 'right' ? W - 64 : W - 36;
  const areaW = areaRight - areaLeft;
  const paperCenterX = (MARGIN_X + W) / 2;
  const useSandwich = count >= 6;
  const topItems = useSandwich ? ordered.slice(0, Math.ceil(count / 2)) : ordered;
  const botItems = useSandwich ? ordered.slice(Math.ceil(count / 2)) : [];
  const maxRowCount = useSandwich ? Math.max(topItems.length, botItems.length) : count;
  const ticketW = useSandwich
    ? (maxRowCount <= 4 ? 292 : maxRowCount <= 7 ? 245 : 215)
    : (count <= 3 ? 375 : 308);
  const ticketH = Math.round(ticketW * 1.26);
  const tilts = [-6, 5, -4, 6, -3, 7, -5, 4, -2, 5];
  const drawWaveRow = (items, yBase, tw, th, rowOffset, waveCycles, waveAmp, maxBottomY = Infinity) => {
    const n = items.length;
    if (!n) return;
    const maxStep = tw * 0.56;
    const stepX = n > 1 ? Math.min(maxStep, (areaW - tw * 0.72) / (n - 1)) : 0;
    const span = tw + stepX * (n - 1);
    const startX = areaLeft + Math.max(0, (areaW - span) / 2);
    items.forEach((item, idx) => {
      const i = idx + rowOffset;
      const t = n > 1 ? idx / (n - 1) : 0.5;
      const waveY = Math.sin((t * waveCycles + rowOffset * 0.17) * Math.PI * 2) * waveAmp;
      const jitterY = seededJitter(i * 3.1 + 1.7) * 20;
      const jitterX = seededJitter(i * 5.7 + 4.2) * 14;
      const deg = tilts[i % tilts.length] * 0.4 + seededJitter(i * 9.3 + 2.4) * 7.5;
      const x = Math.max(areaLeft, Math.min(areaRight - tw, startX + idx * stepX + jitterX));
      const rawY = yBase + waveY + jitterY;
      const y = Math.min(rawY, maxBottomY - th);
      const ticket = posterTicket(item.img, tw, th, item.film.titre);
      tilted(ctx, x, y, tw, th, deg, () => {
        shadow(ctx, 22, 11, 0.28);
        ctx.drawImage(ticket, 0, 0);
      });
    });
  };
  let label = '';
  let sub = '';
  if (heroType === 'films') {
    label = String(s.totalFilms || 0);
    sub = 'séances ce mois-ci';
  } else if (heroType === 'vo') {
    label = s.voPercentage == null ? '—' : `${s.voPercentage}%`;
    sub = 'en version originale';
  } else {
    label = `${Math.round((s.totalDuration || 0) / 60)}h`;
    sub = 'dans le noir';
  }
  const statLine = useSandwich ? 9 : (count <= 2 ? 13 : 12);
  const statY = base(statLine);
  const subY = base(statLine + 1);
  const statFont = serif(168);
  ctx.font = statFont;
  const rawW = ctx.measureText(label).width;
  const maxStatW = 460;
  const statW = Math.min(rawW, maxStatW);
  const statX = paperCenterX - statW / 2;
  const noteText = heroNote || autoPunchline({ ...stats, totalFilms: s.totalFilms });
  write(ctx, label, statX, statY, statFont, { color: INK, max: maxStatW });
  fit(ctx, sub, hand, 46, 30, areaW);
  write(ctx, sub, paperCenterX, subY, ctx.font, { color: INK, align: 'center', max: areaW });
  penCircle(ctx, statX + statW / 2, statY - 56, Math.max(138, statW * 0.65), 102, -5);
  drawWaveRow(topItems, useSandwich ? 195 : 230, ticketW, ticketH, 0, useSandwich ? 1.35 : 1.15, 34);
  if (useSandwich && botItems.length > 0) {
    const base11Cap = base(11) * 1.02;
    const botYBase = Math.min(831 + 6, base11Cap);
    const band15to16 = base(16) - base(15);
    const maxBottomY = base(15) + band15to16 * 0.6;
    drawWaveRow(botItems, botYBase, ticketW, ticketH, topItems.length, 1.55, 36, maxBottomY);
  }
  fit(ctx, noteText, hand, 52, 34, W - MARGIN_X - 64);
  write(ctx, noteText, 167, base(16), ctx.font, { color: RED, max: W - MARGIN_X - 64 });
  return canvas;
}

/* ───────────────────────────────────────────────────────────────────────────
 * PAGE 2 — Bilan : post-it, ticket de caisse, billet de salle, bâtons, Capucines
 * ─────────────────────────────────────────────────────────────────────────── */
/* Valeur la plus fréquente d'un champ, avec son nombre d'occurrences. */
function mostFrequent(items, read) {
  const counts = new Map();
  items.forEach((item) => {
    const value = String(read(item.film || {}) || '').trim();
    if (value) counts.set(value, (counts.get(value) || 0) + 1);
  });
  const [name, count] = [...counts].sort((a, b) => b[1] - a[1])[0] || [null, 0];
  return { name, count };
}

const formatDuration = (minutes) => {
  const total = Math.round(minutes || 0);
  const h = Math.floor(total / 60);
  const m = String(total % 60).padStart(2, '0');
  return h ? `${h}h${m}` : `${total} min`;
};

/* Papier posé sur le carnet ; le contenu est dessiné dans son repère. */
function paper(ctx, x, y, w, h, deg, color, draw, taped = false) {
  tilted(ctx, x, y, w, h, deg, () => {
    ctx.save();
    shadow(ctx, 16, 8, 0.18);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    draw();
    if (taped) tape(ctx, w / 2, 2, w * 0.3, 0);
  });
}

/* Texte manuscrit incliné, sur une ou plusieurs lignes. */
function scribble(ctx, lines, x, y, size, deg, { color = RED, max, align = 'left' } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((deg * Math.PI) / 180);
  lines.forEach((line, i) => write(ctx, line, 0, i * size * 1.1, hand(size), { color, max, align }));
  ctx.restore();
}

/* Bâtons de comptage, groupés par 5 (le cinquième barre les quatre autres). */
function tally(ctx, x, y, count, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = count > 10 ? 4 : 6;
  ctx.lineCap = 'round';
  const groups = Math.ceil(count / 5);
  const k = Math.min(1, 180 / (Math.max(1, groups) * 100));
  ctx.translate(x, y);
  ctx.scale(k, 1);
  const line = (x1, y1, x2, y2) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  for (let g = 0; g < groups; g += 1) {
    const n = Math.min(5, count - g * 5);
    for (let i = 0; i < Math.min(4, n); i += 1) {
      line(g * 100 + 12 + i * 22, 8 + (i % 2) * 3, g * 100 + 8 + i * 22, 70);
    }
    if (n === 5) line(g * 100, 55, g * 100 + 90, 20);
  }
  if (!count) line(12, 40, 48, 40);
  ctx.restore();
}

function statsPage(data, side) {
  const {
    stats,
    heroType,
    monthLabel = '',
    filmsWithImg = [],
    capucinesLogo = null,
  } = data;
  const s = resolveStats(data);
  const [canvas, ctx] = notebook(side);
  const galinoy = (sz) => `600 ${sz}px Galinoy, Caveat, cursive`;
  write(ctx, 'bilan du mois', 167, base(1), galinoy(44), { color: RED });

  // Post-it : note moyenne
  const hasRating = s.avgRating != null;
  const ratio = hasRating ? s.avgRating / s.ratingScale : 0;
  let verdict = 'pas encore de note';
  if (hasRating) verdict = ratio >= 0.72 ? 'un bon cru !' : ratio >= 0.48 ? 'un mois correct' : 'peut mieux faire…';
  paper(ctx, 170, 135, 370, 340, -3, '#f6e58d', () => {
    write(ctx, 'ma note moyenne', 185, 78, hand(42), { align: 'center' });
    const value = hasRating ? Number(s.avgRating).toFixed(1).replace('.', ',') : '—';
    const suffix = hasRating ? `/${s.ratingScale}` : '';
    ctx.font = hand(138);
    const valueW = ctx.measureText(value).width;
    ctx.font = hand(60);
    const start = (370 - valueW - ctx.measureText(suffix).width) / 2;
    write(ctx, value, start, 218, hand(138), { color: RED });
    write(ctx, suffix, start + valueW, 218, hand(60), { color: RED });
    write(ctx, verdict, 185, 290, hand(40), { align: 'center', max: 320 });
  }, true);

  // Ticket de caisse : la stat déjà en vedette page 1 est retirée
  const rewatches = stats.rewatchSessionCount || 0;
  const showVo = heroType !== 'vo' && s.voPercentage != null;
  const rows = [
    heroType !== 'films' && ['Séances', String(s.totalFilms || 0)],
    showVo && ['Version originale', `${Math.round(s.voPercentage)} %`],
    ['Durée moyenne', formatDuration(s.averageDurationMinutes)],
    (heroType === 'films' || heroType === 'vo') && ['Durée totale', formatDuration(s.totalDuration)],
    rewatches > 0 && [rewatches > 1 ? 'Rediffusions' : 'Rediffusion', String(rewatches)],
  ].filter(Boolean);
  const voNote = showVo && s.voPercentage >= 60;
  const ticketH = 120 + rows.length * 60 + (voNote ? 80 : 20);
  paper(ctx, 610, 115, 400, ticketH, 2.5, '#fdfcf8', () => {
    write(ctx, 'TICKET DU MOIS', 200, 66, typed(30, 700), { align: 'center' });
    ctx.strokeStyle = '#b8b2a4';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    rows.forEach(([label, value], i) => {
      const y = 135 + i * 60;
      write(ctx, label, 30, y, typed(26), { max: 250 });
      write(ctx, value, 370, y, typed(26, 700), { align: 'right', max: 120 });
      ctx.beginPath();
      ctx.moveTo(30, y + 20);
      ctx.lineTo(370, y + 20);
      ctx.stroke();
    });
    ctx.setLineDash([]);
    if (voNote) scribble(ctx, ['la VO avant tout ↑'], 34, ticketH - 30, 42, -4);
  }, true);

  // Billet : salle et siège préférés
  const cinema = mostFrequent(filmsWithImg, (f) => f.cinema || f.salle);
  const seat = mostFrequent(filmsWithImg, (f) => f.seat || f.siege);
  const hasCapucines = s.capucinesCount > 0;
  const shift = hasCapucines ? 0 : 90;
  const hasRoom = Boolean(cinema.name || seat.name);
  if (hasRoom) {
    paper(ctx, 165, 585 + shift, 600, 230, -2, '#f3dcc0', () => {
      write(ctx, 'MA SALLE FÉTICHE', 30, 48, typed(22));
      const room = cinema.name || '—';
      fit(ctx, room, hand, 78, 36, 360);
      write(ctx, room, 30, 135, ctx.font, { max: 360 });
      if (cinema.name) {
        write(ctx, `${cinema.count} séance${cinema.count > 1 ? 's' : ''} sur ${s.totalFilms}`, 30, 188, typed(22));
      }
      ctx.strokeStyle = '#9a7b5c';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(420, 0);
      ctx.lineTo(420, 230);
      ctx.stroke();
      ctx.setLineDash([]);
      write(ctx, 'SIÈGE', 510, 75, typed(22), { align: 'center' });
      write(ctx, seat.name || '—', 510, 148, typed(64, 700), { align: 'center', max: 150 });
    });
    if (seat.count >= 2 && seat.count * 2 >= s.totalFilms) {
      scribble(ctx, ['← toujours la', 'même place !'], 800, 690 + shift, 44, -6, { max: 220 });
    }
  }

  // Rythme : bâtons par semaine
  const weeks = [0, 0, 0, 0];
  filmsWithImg.forEach((item) => {
    const day = getDayOfMonth(item.film);
    if (day !== null) weeks[Math.min(3, Math.floor((day - 1) / 7))] += 1;
  });
  const weekly = stats.weeklyCounts?.length >= 4 ? stats.weeklyCounts.slice(0, 4) : weeks;
  const peak = Math.max(...weekly);
  const rhythmY = 880 + shift * 1.6 - (hasRoom ? 0 : 250);
  write(ctx, 'mon rythme', 167, rhythmY + 50, base (11), hand(52));
  weekly.forEach((n, i) => {
    const x = 175 + i * 215;
    tally(ctx, x, rhythmY + 75, n, n === peak && n > 0 ? RED : INK);
    write(ctx, `sem. ${i + 1}`, x, rhythmY + 180, typed(24));
  });

  // Capucines : sticker + phrase, uniquement les mois concernés
  if (hasCapucines) {
    const n = s.capucinesCount;
    const year = monthLabel.match(/\d{4}/)?.[0] || '';
    const seed = Array.from(monthLabel).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    drawCapucinesSticker(ctx, 279, 1208, 0.85, capucinesLogo, year, seed);
    scribble(
      ctx,
      [`et ${n} film${n > 1 ? 's' : ''} de la sélection`, `Capucines vu${n > 1 ? 's' : ''} ce mois-ci !`],
      445, 1195, 58, -2,
      { color: CAPUCINE_BORDEAUX, max: 560 },
    );
  }
  return canvas;
}

/* Helper : sticker vinyle collé à plat (sans ombre, reflet brillant, défaut de pose rare) */
function drawStickerBadge(ctx, x, y, w, h, deg, seed, drawContent) {
  const rPos = seededJitter(seed * 3.7 + 1.3);
  const rRot = seededJitter(seed * 5.9 + 2.7);
  const rFault = seededJitter(seed * 13.1 + 7.9);
  const hasMisalign = rFault > 0.62;
  const hasFold = rFault < -0.68;
  const jx = rPos * (hasMisalign ? 12 : 3);
  const jy = seededJitter(seed * 8.1 + 4.1) * (hasMisalign ? 9 : 2.5);
  const rot = deg + rRot * (hasMisalign ? 11.5 : 2.8);
  const pad = 6;
  const r = 13;
  const totalW = w + pad * 2;
  const totalH = h + pad * 2;
  tilted(ctx, x + jx, y + jy, totalW, totalH, rot, () => {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, totalW, totalH, r);
    ctx.fillStyle = '#fbf8f0';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.translate(pad, pad);
    drawContent(w, h);
    drawVinylSheen(ctx, w, h, pad);
    if (hasFold) {
      const fold = 18;
      ctx.beginPath();
      ctx.moveTo(totalW - fold, -pad);
      ctx.lineTo(totalW + pad, -pad);
      ctx.lineTo(totalW + pad, -pad + fold);
      ctx.closePath();
      ctx.fillStyle = '#e7e2d5';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(totalW - fold, -pad);
      ctx.lineTo(totalW + pad, -pad + fold);
      ctx.strokeStyle = 'rgba(27, 25, 23, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(27, 25, 23, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(0, 0, totalW, totalH, r);
    ctx.stroke();
    ctx.restore();
  });
}

/* Tags sous forme de stickers collés à plat sur le carnet */
function drawFilmTagsOnPaper(ctx, x, y, film = {}, seedBase = 0, logoImg = null) {
  let cursorX = x;
  const isFavorite = Boolean(film.isFavorite || film.explicitHeart || film.coupDeCoeur || film.heart || film.favorite);
  const isCapucines = isTruthyTag(film.capucine ?? film.capucines ?? film.isCapucines);
  if (isFavorite) {
    const w = 186;
    const h = 42;
    drawStickerBadge(ctx, cursorX, y - 34, w, h, -3.5, seedBase + 1.1, (sw, sh) => {
      ctx.fillStyle = RED;
      ctx.beginPath();
      ctx.roundRect(0, 0, sw, sh, 8);
      ctx.fill();
      write(ctx, '♥ COUP DE CŒUR', sw / 2, sh * 0.68, typed(18, 700), {
        color: '#fbf8f0',
        align: 'center',
        max: sw - 16,
      });
    });
    cursorX += w + 28;
  }
  if (isCapucines) {
    drawCapucinesTag(ctx, cursorX, y - 13, 0.8, logoImg, seedBase + 2.7);
  }
}

/* Billet posé au format 2:3 + texte directement sur les lignes du carnet */
function drawFilmEntry(ctx, item, { x, y, baseStart, deg, compact, seedIndex = 0, capucinesLogo = null }) {
  const { img, film = {} } = item;
  const title = film.titre || film.title || 'Sans titre';
  const note = film.note ?? film.rating ?? null;
  const comment = (film.comment || film.review || film.commentaire || '').trim();
  const meta = [
    film.cinema || film.salle,
    film.seat || film.siege ? `siège ${film.seat || film.siege}` : null,
    film.vo ? 'VO' : null,
  ].filter(Boolean).join(' · ');
  const ticketW = compact ? 220 : 280;
  const ticketH = Math.round(ticketW * 1.5);
  const ticket = posterTicket(img, ticketW, ticketH, title);
  tilted(ctx, x, y, ticketW, ticketH, deg, () => {
    shadow(ctx, 18, 11, 0.26);
    ctx.drawImage(ticket, 0, 0);
    ctx.shadowColor = 'transparent';
  });
  const r1 = seededJitter(seedIndex * 7.3 + 1.1);
  const r2 = seededJitter(seedIndex * 11.7 + 2.9);
  const r3 = seededJitter(seedIndex * 17.1 + 4.3);
  const tapeW = 88 + Math.round((r1 + 1) * 18);
  const onBottom = r2 > 0.55;
  const tapeX = x + ticketW * (0.14 + (r1 + 1) * 0.30) - tapeW * 0.5;
  const tapeY = onBottom ? y + ticketH - 12 + r3 * 4 : y - 14 + r3 * 6;
  const tapeDeg = deg + r2 * 18;
  tape(ctx, tapeX, tapeY, tapeW, tapeDeg);
  const textX = x + ticketW + 46;
  const rightLimit = W - 56;
  const textMaxW = rightLimit - textX;
  const hasTags = Boolean(
    film.isFavorite ||
    film.explicitHeart ||
    film.coupDeCoeur ||
    film.favorite ||
    isTruthyTag(film.capucine ?? film.capucines ?? film.isCapucines)
  );
  let line = baseStart;
  if (hasTags) {
    drawFilmTagsOnPaper(ctx, textX, base(line), film, seedIndex * 10, item.capucinesLogo ?? capucinesLogo);
    line += 1;
  }
  fit(ctx, title, serif, compact ? 42 : 50, 28, textMaxW - 125);
  write(ctx, title, textX, base(line), ctx.font, { color: INK, max: textMaxW - 125 });
  if (note != null && note !== '') {
    const scale = film.ratingScale === 10 ? 10 : 5;
    const noteLabel = typeof note === 'number' ? `${note}/${scale}` : String(note);
    const cx = rightLimit - 56;
    const cy = base(line) - 18;
    penCircle(ctx, cx, cy, 58, 34, -4);
    write(ctx, noteLabel, cx, base(line) - 4, hand(34), { color: RED, align: 'center' });
  }
  line += 1;
  if (meta) {
    write(ctx, meta.toUpperCase(), textX, base(line), typed(18, 700), {
      color: 'rgba(27,25,23,0.58)',
      max: textMaxW,
    });
    line += 1;
  }
  if (comment) {
    const wrapLines = (fontSize) => {
      ctx.font = hand(fontSize);
      const words = comment.split(/\s+/);
      const lines = [];
      let current = '';
      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (ctx.measureText(candidate).width <= textMaxW) {
          current = candidate;
        } else {
          if (current) lines.push(current);
          current = word;
        }
      }
      if (current) lines.push(current);
      return lines;
    };
    const maxAvailableLines = Math.max(2, (compact ? (baseStart + 5) : 15) - line + 1);
    let fontSize = compact ? 34 : 38;
    let lines = wrapLines(fontSize);
    while (lines.length > maxAvailableLines && fontSize > 22) {
      fontSize -= 2;
      lines = wrapLines(fontSize);
    }
    lines.forEach((txt, idx) => {
      write(ctx, txt, textX, base(line + idx), hand(fontSize), {
        color: INK,
        max: textMaxW,
      });
    });
  }
}

/* PAGE(S) CARNET — 1 à 2 billets 2:3 posés libres sur les lignes */
function filmEntriesPage(entries, pageIndex, totalPages, side, capucinesLogo = null) {
  const [canvas, ctx] = notebook(side);
  const galinoy = (s) => `600 ${s}px Galinoy, Caveat, cursive`;
  const leftX = side === 'left' ? 115 : 95;
  write(ctx, 'les séances du mois', 167, base(1), galinoy(44), { color: RED });
  if (totalPages > 1) {
    write(ctx, `${pageIndex + 1}/${totalPages}`, W - 56, base(1), typed(24, 700), {
      color: 'rgba(27,25,23,0.55)',
      align: 'right',
    });
  }
  if (entries.length === 1) {
    drawFilmEntry(ctx, entries[0], {
      x: leftX,
      y: base(3.0),
      baseStart: 4,
      deg: -2.0 + seededJitter(pageIndex * 5.3 + 1) * 1.4,
      compact: false,
      seedIndex: pageIndex * 2 + 1,
      capucinesLogo,
    });
  } else {
    drawFilmEntry(ctx, entries[0], {
      x: leftX,
      y: base(2.1),
      baseStart: 3,
      deg: -2.4 + seededJitter(pageIndex * 5.3 + 1) * 1.2,
      compact: true,
      seedIndex: pageIndex * 2 + 1,
      capucinesLogo,
    });
    drawFilmEntry(ctx, entries[1], {
      x: leftX + 12,
      y: base(9.2),
      baseStart: 10,
      deg: 2.0 + seededJitter(pageIndex * 5.3 + 2) * 1.2,
      compact: true,
      seedIndex: pageIndex * 2 + 2,
      capucinesLogo,
    });
  }
  return canvas;
}

/* PAGE 4 — Genres & langues (masquée si < 3 genres) */
function genresPage(data, side) {
  const { stats } = data;
  const [canvas, ctx] = notebook(side);
  write(ctx, 'Mes genres', 167, base(2.1), serif(112));
  write(ctx, 'du mois', 167, base(3.15), serif(92), { color: RED });
  const genreSource = stats.genreDistribution || stats.genres || {};
  const genres = Object.entries(genreSource).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxCount = genres[0]?.[1] || 1;
  const maxBarW = W - 167 - 80;
  let y = base(4.6);
  genres.forEach(([name, count], i) => {
    const w = Math.max(40, Math.round((count / maxCount) * maxBarW));
    write(ctx, `${i + 1}. ${name}`, 167, y, sans(36, 600));
    write(ctx, `${count} film${count > 1 ? 's' : ''}`, W - 80, y, typed(28, 700), { align: 'right', color: 'rgba(27,25,23,.55)' });
    ctx.fillStyle = 'rgba(27,25,23,.09)';
    roundedRect(ctx, 167, y + 16, maxBarW, 34, 17);
    ctx.fill();
    ctx.fillStyle = i === 0 ? RED : INK;
    roundedRect(ctx, 167, y + 16, w, 34, 17);
    ctx.fill();
    y += 126;
  });
  const langs = Object.entries(stats.languageDistribution || {}).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const totalLangs = langs.reduce((acc, [, v]) => acc + v, 0) || 1;
  if (langs.length > 0) {
    write(ctx, 'LANGUES', 167, base(13.6), typed(28, 700), { color: 'rgba(27,25,23,.5)' });
    let lx = 167;
    langs.forEach(([lang, count], i) => {
      const pct = Math.round((count / totalLangs) * 100);
      write(ctx, `${pct}%`, lx, base(14.7), serif(78), { color: i === 0 ? RED : INK });
      write(ctx, lang.toUpperCase(), lx, base(15.3), typed(24, 700), { color: 'rgba(27,25,23,.6)' });
      lx += 210;
    });
  }
  return canvas;
}

/* PAGE 5 — Duel Coup de cœur / À oublier */
function topFlopPage(data, side) {
  const { stats, bestImg, worstImg, scale } = data;
  const [canvas, ctx] = notebook(side);
  write(ctx, 'Top & Flop', 167, base(2.1), serif(112));
  if (stats.bestMovie) {
    polaroid(ctx, { img: bestImg, caption: stats.bestMovie.titre || 'Coup de cœur' }, 175, 250, 420, -4);
    tape(ctx, 385, 254, 150, 3);
    write(ctx, 'COUP DE CŒUR', 630, base(5.3), typed(30, 700), { color: RED });
    write(ctx, `${String(stats.bestMovie.note || '—').replace('.', ',')} / ${scale}`, 630, base(6.4), serif(74), { color: RED });
    write(ctx, 'La vraie claque du mois.', 630, base(7.3), hand(52));
  }
  if (stats.worstMovie) {
    polaroid(ctx, { img: worstImg, caption: stats.worstMovie.titre || 'À oublier' }, 575, 690, 400, 4);
    tape(ctx, 775, 694, 150, -4);
    write(ctx, 'PLUS DIFFICILE', 167, base(11.3), typed(30, 700), { color: 'rgba(27,25,23,.55)' });
    write(ctx, `${String(stats.worstMovie.note || '—').replace('.', ',')} / ${scale}`, 167, base(12.4), serif(74), { color: INK });
    write(ctx, 'On passe vite à la suite.', 167, base(13.3), hand(52), { color: 'rgba(27,25,23,.7)' });
  }
  return canvas;
}

/* PAGE 6 — Archétype + Débat en commentaire (appel à l'engagement) */
function profileActionPage(data, side) {
  const { stats, scale, debateQuestion, bonusImage, nextMonthLabel } = data;
  const s = resolveStats(data);
  const [canvas, ctx] = notebook(side);
  const genreSource = stats.genreDistribution || stats.genres || {};
  const topGenre = Object.entries(genreSource).sort((a, b) => b[1] - a[1])[0]?.[0] || 'default';
  const archetype = getArchetype(topGenre, s.avgRating || 0, scale);
  write(ctx, 'MON PROFIL DU MOIS', 167, base(1.9), typed(28, 700), { color: RED });
  fit(ctx, archetype.name, serif, 98, 60, W - 240);
  write(ctx, archetype.name, 167, base(3.4), ctx.font);
  ctx.font = sans(40, 400);
  const desc = flow(ctx, archetype.desc, () => (bonusImage?.img ? 520 : W - 250), 4.4, 7.6);
  desc.rows.forEach(([row, k]) => write(ctx, row, 167, base(k), ctx.font));
  if (bonusImage?.img) {
    polaroid(ctx, bonusImage, 645, 315, 355, 3.5);
    tape(ctx, 822, 318, 140, -5);
  }
  const question = debateQuestion || 'Quel film du mois tu aurais mis plus haut (ou plus bas) ?';
  write(ctx, 'À toi de jouer', 167, base(9.8), hand(84), { color: RED });
  ctx.font = sans(44, 600);
  const qRows = flow(ctx, question, () => W - 260, 10.9, 13.4);
  qRows.rows.forEach(([row, k]) => write(ctx, row, 167, base(k), ctx.font));
  tilted(ctx, 190, 1090, 700, 96, -1.5, () => {
    ctx.fillStyle = 'rgba(226,212,160,.94)';
    ctx.fillRect(0, 0, 700, 96);
    write(ctx, 'Dis-le en commentaire · ♥', 350, 62, sans(42, 600), { align: 'center', max: 650 });
  });
  write(ctx, `Rendez-vous début ${nextMonthLabel}`, 167, base(16.1), typed(26, 700), { color: 'rgba(27,25,23,.52)' });
  return canvas;
}

/* ───────────────────────────────────────────────────────────────────────────
 * ORCHESTRATEUR : resserre automatiquement si le mois est pauvre
 * ─────────────────────────────────────────────────────────────────────────── */
export async function renderRecapCarousel(data) {
  const galinoy = (sz) => `600 ${sz}px Galinoy, Caveat, cursive`;
  await Promise.all([
    serif(80),
    sans(30, 400),
    sans(30, 600),
    hand(52),
    typed(30),
    typed(30, 700),
    pillTyped(18, 900),
    rounded(42),
    galinoy(44),
    galinoy(46),
  ].map((font) => document.fonts.load(font))).catch(() => {});
  const { stats = {}, filmsWithImg = [] } = data;
  const capucinesLogo = data.capucinesLogo ?? await loadCapucineLogo();
  const pageData = { ...data, capucinesLogo };
  const s = resolveStats(data);
  const genreSource = stats.genreDistribution || stats.genres || {};
  const genreCount = Object.keys(genreSource).length;
  const totalFilms = s.totalFilms;
  const builders = [
    (side) => coverPage(pageData, side),
  ];
  if (totalFilms >= 1 || s.ratedCount >= 2) {
    builders.push((side) => statsPage(pageData, side));
  }
  const filmChunks = [];
  for (let i = 0; i < filmsWithImg.length; i += 2) {
    filmChunks.push(filmsWithImg.slice(i, i + 2));
  }
  filmChunks.forEach((chunk, idx) => {
    builders.push((side) => filmEntriesPage(chunk, idx, filmChunks.length, side, capucinesLogo));
  });
  if (genreCount >= 3) builders.push((side) => genresPage(pageData, side));
  if (stats.bestMovie && stats.worstMovie && stats.bestMovie !== stats.worstMovie) {
    builders.push((side) => topFlopPage(pageData, side));
  }
  builders.push((side) => profileActionPage(pageData, side));
  return builders.map((build, i) => build(i % 2 ? 'right' : 'left'));
}