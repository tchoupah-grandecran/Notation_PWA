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

const CAPUCINE_BORDEAUX = '#800020';
export const CAPUCINE_LOGO_URL = 'https://i.imgur.com/lg1bkrO.png';

const hand = (s) => `600 ${s}px Caveat, cursive`;
const typed = (s, w = 400) => `${w} ${s}px "Courier Prime", Courier, monospace`;
const pillTyped = (s, w = 800) => `${w} ${s}px Outfit, "Courier Prime", Courier, monospace`;
const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

/* Helper optionnel : charge le logo Capucines sans bloquer le rendu si CORS/Imgur échoue */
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

function drawFittedLogo(ctx, img, maxDiameter) {
  const ratio = img.naturalWidth / img.naturalHeight || 1;
  let drawW = maxDiameter;
  let drawH = maxDiameter;

  if (ratio > 1) {
    drawH = maxDiameter / ratio;
  } else {
    drawW = maxDiameter * ratio;
  }

  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
}

/**
 * Dessine un texte le long d'un arc centré sur (0, 0).
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} radius
 * @param {number} startAngle radians (0 = droite, -PI/2 = haut)
 * @param {number} sweepAngle radians (positif = sens horaire, négatif = anti-horaire)
 * @param {boolean} flipUpsideDown true pour l'arc du bas (lecture à l'endroit)
 */
function drawArcText(ctx, text, radius, startAngle, sweepAngle, flipUpsideDown = false) {
  const chars = [...text];
  if (!chars.length) return;

  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth = widths.reduce((sum, w) => sum + w, 0);
  const totalAngle = totalWidth / radius;
  const dir = sweepAngle >= 0 ? 1 : -1;

  // Centre l'arc sur startAngle
  let angle = startAngle - (totalAngle / 2) * dir;

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    const w = widths[i];
    const step = w / radius;
    const charAngle = angle + (step / 2) * dir;

    ctx.save();
    ctx.rotate(charAngle + (flipUpsideDown ? -Math.PI / 2 : Math.PI / 2));
    if (flipUpsideDown) {
      ctx.rotate(Math.PI);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, 0, -radius);
    ctx.restore();

    angle += step * dir;
  }
}

/* Médaillon rond Capucines (page bilan) — bordeaux #800020, collé à plat */
function drawCapucinesSticker(ctx, cx, cy, r, logoImg, year = new Date().getFullYear()) {
  const yearLabel = String(year ?? '').trim();
  const topLabel = 'CAPUCINES DU CINÉMA FRANÇAIS';
  const bottomLabel = yearLabel ? `• ${yearLabel} •` : '•';

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-4 * (Math.PI / 180));

  // Bordure die-cut blanche/crème (sans ombre)
  ctx.beginPath();
  ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
  ctx.fillStyle = '#fbf8f0';
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = Math.max(3, r * 0.045);
  ctx.strokeStyle = CAPUCINE_BORDEAUX;
  ctx.stroke();
  ctx.clip();

  // Anneau fin intérieur pour délimiter la piste du texte circulaire
  const trackRadius = r * 0.78;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(128, 0, 32, 0.22)';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Texte circulaire autour du logo
  ctx.fillStyle = CAPUCINE_BORDEAUX;
  ctx.font = pillTyped(Math.max(10, Math.round(r * 0.125)), 800);
  drawArcText(ctx, topLabel, trackRadius, -Math.PI / 2, Math.PI * 1.35, false);

  ctx.font = typed(Math.max(10, Math.round(r * 0.12)), 700);
  drawArcText(ctx, bottomLabel, trackRadius, Math.PI / 2, -Math.PI * 0.7, true);

  // Logo centré (aspect-fit) ou repli typographique centré
  const hasLogo = Boolean(logoImg && logoImg.complete && logoImg.naturalWidth > 0);
  if (hasLogo) {
    drawFittedLogo(ctx, logoImg, r * 0.92);
  } else {
    write(ctx, 'CAPUCINES', 0, -r * 0.12, pillTyped(Math.max(12, Math.round(r * 0.15)), 900), {
      color: CAPUCINE_BORDEAUX,
      align: 'center',
      max: r * 1.05,
    });
    write(ctx, '✦', 0, r * 0.06, serif(Math.max(16, Math.round(r * 0.22))), {
      color: CAPUCINE_BORDEAUX,
      align: 'center',
    });
    write(ctx, yearLabel || 'CINÉMA', 0, r * 0.24, typed(Math.max(11, Math.round(r * 0.13)), 700), {
      color: CAPUCINE_BORDEAUX,
      align: 'center',
      max: r * 0.95,
    });
  }

  drawVinylSheen(ctx, r * 2, r * 2, r);
  ctx.restore();

  // Contour externe léger du die-cut
  ctx.beginPath();
  ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(27, 25, 23, 0.16)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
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

function drawStatReceipt(ctx, x, y, w, h, deg, { label, value, sub, note, tint = '#f7f4ec' }) {
  tilted(ctx, x, y, w, h, deg, () => {
    shadow(ctx, 14, 8, 0.22);
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h - 7);
    const steps = 14;
    for (let i = steps; i >= 0; i--) {
      const px = (w / steps) * i;
      const py = h - (i % 2 === 0 ? 7 : 0);
      ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = 'rgba(27,25,23,0.08)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    write(ctx, label.toUpperCase(), w / 2, 34, typed(19, 700), {
      color: 'rgba(27,25,23,0.68)',
      align: 'center',
      max: w - 26,
    });
    fit(ctx, value, serif, 56, 30, w - 28);
    write(ctx, value, w / 2, h * 0.56, ctx.font, {
      color: INK,
      align: 'center',
      max: w - 28,
    });
    if (sub) {
      write(ctx, sub, w / 2, h * 0.75, typed(17, 600), {
        color: 'rgba(27,25,23,0.65)',
        align: 'center',
        max: w - 26,
      });
    }
    if (note) {
      write(ctx, note, w / 2, h - 22, hand(25), {
        color: RED,
        align: 'center',
        max: w - 24,
      });
    }
  });
  tape(ctx, x + w / 2 - 42, y - 14, 84, deg * 0.6 - 2);
}

/* Médaillon rond Capucines (page bilan) — bordeaux #800020, collé à plat */
function drawCapucinesSticker(ctx, cx, cy, r, logoImg) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-4 * (Math.PI / 180));

  // Bordure die-cut blanche/crème (sans ombre)
  ctx.beginPath();
  ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
  ctx.fillStyle = '#fbf8f0';
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = CAPUCINE_BORDEAUX;
  ctx.stroke();
  ctx.clip();

  if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
    ctx.drawImage(logoImg, -r * 0.52, -r * 0.72, r * 1.04, r * 0.78);
    write(ctx, 'CAPUCINES', 0, r * 0.44, pillTyped(18, 900), {
      color: CAPUCINE_BORDEAUX,
      align: 'center',
      max: r * 1.65,
    });
  } else {
    write(ctx, 'LES CAPUCINES', 0, -16, pillTyped(14, 900), {
      color: CAPUCINE_BORDEAUX,
      align: 'center',
      max: r * 1.65,
    });
    write(ctx, '✦', 0, 12, serif(26), {
      color: CAPUCINE_BORDEAUX,
      align: 'center',
    });
    write(ctx, 'DU CINÉMA', 0, 36, pillTyped(13, 900), {
      color: CAPUCINE_BORDEAUX,
      align: 'center',
      max: r * 1.65,
    });
  }

  drawVinylSheen(ctx, r * 2, r * 2, r);
  ctx.restore();

  ctx.beginPath();
  ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(27, 25, 23, 0.16)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function statsPage(data, side) {
  const {
    stats,
    heroType,
    filmsWithImg = [],
    capucinesLogo = null,
  } = data;
  const s = resolveStats(data);
  const [canvas, ctx] = notebook(side);
  const galinoy = (sz) => `600 ${sz}px Galinoy, Caveat, cursive`;
  write(ctx, 'bilan du mois', 167, base(1), galinoy(46), { color: RED });

  const totalMin = Math.round(s.totalDuration || 0);
  const totalH = Math.floor(totalMin / 60);
  const totalM = totalMin % 60;
  const avgMin = s.averageDurationMinutes;
  const avgH = Math.floor(avgMin / 60);
  const avgM = avgMin % 60;
  const totalStr = totalM ? `${totalH}h ${String(totalM).padStart(2, '0')}m` : `${totalH}h`;
  const avgStr = avgH ? `${avgH}h${String(avgM).padStart(2, '0')}` : `${avgM} min`;

  const cards = [];
  if (heroType !== 'films') {
    cards.push({
      label: 'Séances',
      value: String(s.totalFilms || 0),
      sub: s.uniqueFilms ? `${s.uniqueFilms} films uniques` : 'dans le mois',
      note: (s.totalFilms || 0) >= 12 ? 'gros mois !' : 'beau rythme',
      tint: '#f8f5ee',
    });
  }
  if (heroType !== 'vo') {
    cards.push({
      label: 'Version originale',
      value: s.voPercentage == null ? '—' : `${s.voPercentage}%`,
      sub: s.voCount != null ? `${s.voCount} séances en VO` : 'ratio VO / VF',
      note: (s.voPercentage || 0) >= 70 ? 'cinéphile assumé' : null,
      tint: '#f4f0e4',
    });
  }
  if (heroType === 'duration') {
    cards.push({
      label: 'Temps moyen',
      value: avgStr,
      sub: 'par séance',
      note: avgMin >= 130 ? 'format long !' : null,
      tint: '#f1e7d5',
    });
  } else {
    cards.push({
      label: 'Temps passé',
      value: totalStr,
      sub: `moy. ${avgStr} / séance`,
      note: null,
      tint: '#f1e7d5',
    });
  }
  const highThreshold = s.ratingScale === 10 ? 8 : 4;
  cards.push({
    label: 'Note moyenne',
    value: s.avgRating != null ? `${Number(s.avgRating).toFixed(1).replace('.', ',')}/${s.ratingScale}` : '—',
    sub: s.ratedCount ? `sur ${s.ratedCount} notes` : 'ressenti du mois',
    note: (s.avgRating || 0) >= highThreshold ? 'un grand cru' : null,
    tint: '#f7f4ec',
  });
  if (s.favoriteCinema || s.favoriteSeat) {
    cards.push({
      label: s.favoriteSeat ? 'Salle & siège' : 'Salle fétiche',
      value: s.favoriteCinema || '—',
      sub: s.favoriteSeat
        ? `siège favori : ${s.favoriteSeat}`
        : (s.favoriteCinemaCount ? `${s.favoriteCinemaCount} visites` : ''),
      note: null,
      tint: '#f3f1e8',
    });
  }

  const positions = [
    { x: 145, y: 155, w: 300, h: 205, deg: -3.2 },
    { x: 525, y: 135, w: 340, h: 215, deg: 2.6 },
    { x: 225, y: 405, w: 325, h: 200, deg: -1.8 },
    { x: 600, y: 405, w: 310, h: 195, deg: 3.1 },
    { x: 355, y: 615, w: 360, h: 165, deg: -1.2 },
  ];
  cards.slice(0, positions.length).forEach((card, i) => {
    const pos = positions[i];
    drawStatReceipt(ctx, pos.x, pos.y, pos.w, pos.h, pos.deg, card);
  });

  // ── THERMOMÈTRE / RYTHME DU MOIS (supporte JJ/MM/AAAA, ISO et date.day) ──
  const weekCounts = Array.isArray(stats.weeklyCounts) && stats.weeklyCounts.length >= 4
    ? stats.weeklyCounts.slice(0, 4)
    : (() => {
        const w = [0, 0, 0, 0];
        filmsWithImg.forEach((item) => {
          const day = getDayOfMonth(item.film);
          if (day !== null) {
            const idx = Math.min(3, Math.floor((day - 1) / 7));
            w[idx] += 1;
          }
        });
        return w;
      })();

  const maxWeek = Math.max(1, ...weekCounts);
  const peakIdx = weekCounts.indexOf(maxWeek);
  const chartX = 165;
  const chartW = 730;
  const chartTop = 890;
  const chartBaseY = 1045;
  write(ctx, 'RYTHME DU MOIS', chartX, 825, typed(28, 700), { color: RED });
  write(ctx, 'Mon thermomètre cinéma', chartX, 862, hand(34), { color: INK });
  ctx.save();
  ctx.strokeStyle = 'rgba(27,25,23,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(chartX, chartBaseY);
  ctx.lineTo(chartX + chartW, chartBaseY);
  ctx.stroke();
  const pts = weekCounts.map((val, i) => ({
    x: chartX + 60 + i * ((chartW - 120) / 3),
    y: chartBaseY - 18 - (val / maxWeek) * (chartBaseY - chartTop - 18),
    val,
  }));
  ctx.strokeStyle = '#3a3530';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 0; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) / 2;
    ctx.bezierCurveTo(midX, pts[i].y, midX, pts[i + 1].y, pts[i + 1].x, pts[i + 1].y);
  }
  ctx.stroke();
  pts.forEach((p, i) => {
    ctx.strokeStyle = 'rgba(27,25,23,0.75)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, chartBaseY - 7);
    ctx.lineTo(p.x, chartBaseY + 7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, i === peakIdx ? 9 : 6, 0, Math.PI * 2);
    ctx.fillStyle = i === peakIdx ? RED : INK;
    ctx.fill();
    write(ctx, `${p.val} film${p.val > 1 ? 's' : ''}`, p.x, p.y - 18, hand(29), {
      color: i === peakIdx ? RED : INK,
      align: 'center',
    });
    write(ctx, `Sem. ${i + 1}`, p.x, chartBaseY + 34, typed(21, 600), {
      color: 'rgba(27,25,23,0.75)',
      align: 'center',
    });
  });
  ctx.restore();

  if (s.capucinesCount > 0) {
    drawStatReceipt(ctx, 430, 1140, 290, 96, -2.2, {
      label: 'sélection festival',
      value: `${s.capucinesCount} film${s.capucinesCount > 1 ? 's' : ''} vu${s.capucinesCount > 1 ? 's' : ''}`,
      tint: '#f8f5ee',
    });
    drawCapucinesSticker(ctx, 845, 1185, 86, capucinesLogo);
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
    const w = 192;
    const h = 42;
    drawStickerBadge(ctx, cursorX, y - 34, w, h, 2.8, seedBase + 2.7, (sw, sh) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(0, 0, sw, sh, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(128, 0, 32, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const hasLogo = logoImg && logoImg.complete && logoImg.naturalWidth > 0;
      if (hasLogo) {
        ctx.drawImage(logoImg, 12, 9, 24, 24);
        write(ctx, 'CAPUCINES', 44, sh * 0.68, pillTyped(18, 900), {
          color: CAPUCINE_BORDEAUX,
          align: 'left',
          max: sw - 54,
        });
      } else {
        write(ctx, '✦ CAPUCINES', sw / 2, sh * 0.68, pillTyped(18, 900), {
          color: CAPUCINE_BORDEAUX,
          align: 'center',
          max: sw - 16,
        });
      }
    });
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
    write(ctx, 'PLUS DIFFICLE', 167, base(11.3), typed(30, 700), { color: 'rgba(27,25,23,.55)' });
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
    galinoy(44),
    galinoy(46),
  ].map((font) => document.fonts.load(font))).catch(() => {});
  const { stats = {}, filmsWithImg = [], capucinesLogo = null } = data;
  const s = resolveStats(data);
  const genreSource = stats.genreDistribution || stats.genres || {};
  const capucineLogo = await loadCapucineLogo(); // ou CAPUCINE_LOGO_URL par défaut
drawCapucinesSticker(ctx, cx, cy, r, capucineLogo, year);
  const genreCount = Object.keys(genreSource).length;
  const totalFilms = s.totalFilms;
  const builders = [
    (side) => coverPage(data, side),
  ];
  if (totalFilms >= 1 || s.ratedCount >= 2) {
    builders.push((side) => statsPage(data, side));
  }
  const filmChunks = [];
  for (let i = 0; i < filmsWithImg.length; i += 2) {
    filmChunks.push(filmsWithImg.slice(i, i + 2));
  }
  filmChunks.forEach((chunk, idx) => {
    builders.push((side) => filmEntriesPage(chunk, idx, filmChunks.length, side, capucinesLogo));
  });
  if (genreCount >= 3) builders.push((side) => genresPage(data, side));
  if (stats.bestMovie && stats.worstMovie && stats.bestMovie !== stats.worstMovie) {
    builders.push((side) => topFlopPage(data, side));
  }
  builders.push((side) => profileActionPage(data, side));
  return builders.map((build, i) => build(i % 2 ? 'right' : 'left'));
}