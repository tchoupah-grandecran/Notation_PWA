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

const hand = (s) => `600 ${s}px Caveat, cursive`;
const typed = (s, w = 400) => `${w} ${s}px "Courier Prime", Courier, monospace`;
const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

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

/* PAGE 1 — Sandwich organique : stat + cercle rouge dessinés sous les billets,
 * qui mordent dans la marge gauche sans déborder à droite et chevauchent l'ellipse. */
function coverPage(data, side) {
  const { monthLabel, stats, heroType, heroNote, filmsWithImg } = data;
  const [canvas, ctx] = notebook(side);

  const galinoy = (s) => `600 ${s}px Galinoy, Caveat, cursive`;

  write(ctx, 'mon carnet ciné', 167, base(1), galinoy(44), { color: RED });
  stamp(ctx, monthLabel.toUpperCase(), W - 330, 56, 5);

  const ordered = [...filmsWithImg.slice(0, 20)].reverse();
  const count = ordered.length;
  // Autorise la marge à gauche (hors perforations), tout en gardant une marge droite propre.
  const areaLeft = side === 'left' ? 54 : 44;
  const areaRight = side === 'right' ? W - 64 : W - 36;
  const areaW = areaRight - areaLeft;
  const paperCenterX = (MARGIN_X + W) / 2;

  const useSandwich = count >= 6;
  const topItems = useSandwich ? ordered.slice(0, Math.ceil(count / 2)) : ordered;
  const botItems = useSandwich ? ordered.slice(Math.ceil(count / 2)) : [];

  // Taille strictement identique pour les 2 vagues (varie uniquement selon le volume).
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

  // Préparation de la stat centrale
  let label = '';
  let sub = '';
  if (heroType === 'films') {
    label = String(stats.totalFilms || 0);
    sub = 'séances ce mois-ci';
  } else if (heroType === 'vo') {
    label = stats.voPercentage == null ? '—' : `${stats.voPercentage}%`;
    sub = 'en version originale';
  } else {
    label = `${Math.round((stats.totalDuration || 0) / 60)}h`;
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
  const noteText = heroNote || autoPunchline(stats);

  // Calque 1 : chiffre posé sur la ligne + légende centrée sur la ligne suivante
  write(ctx, label, statX, statY, statFont, { color: INK, max: maxStatW });
  fit(ctx, sub, hand, 46, 30, areaW);
  write(ctx, sub, paperCenterX, subY, ctx.font, { color: INK, align: 'center', max: areaW });

  // Calque 2 : ellipse rouge au stylo
  penCircle(
    ctx,
    statX + statW / 2,
    statY - 56,
    Math.max(138, statW * 0.65),
    102,
    -5,
  );

  // Calque 3 : vague du haut (plus anciens)
  drawWaveRow(topItems, useSandwich ? 195 : 230, ticketW, ticketH, 0, useSandwich ? 1.35 : 1.15, 34);

  // Calque 4 : 2e vague (plus récents, au-dessus de l'ellipse et de la pile)
  if (useSandwich && botItems.length > 0) {
    const base11Cap = base(11) * 1.02;
    const botYBase = Math.min(831 + 6, base11Cap);
    const band15to16 = base(16) - base(15);
    const maxBottomY = base(15) + band15to16 * 0.6;
    drawWaveRow(botItems, botYBase, ticketW, ticketH, topItems.length, 1.55, 36, maxBottomY);
  }

  // Phrase personnalisée posée sur la dernière ligne du carnet
  fit(ctx, noteText, hand, 52, 34, W - MARGIN_X - 64);
  write(ctx, noteText, 167, base(16), ctx.font, { color: RED, max: W - MARGIN_X - 64 });

  return canvas;
}

/* PAGE 2 — Liste des séances façon carnet (pastilles + coups de cœur) */
function sessionsPage(data, side) {
  const { stats, monthLabel } = data;
  const [canvas, ctx] = notebook(side);
  write(ctx, 'Au programme', 167, base(2.1), serif(112));
  write(ctx, `${monthLabel} · ${stats.totalFilms} séances (${stats.uniqueFilmCount} films uniques)`, 167, base(3), typed(28, 700), { color: 'rgba(27,25,23,.6)' });

  let x = 167;
  let y = base(4.2);
  const maxW = W - 167 - 70;
  const pillH = 54;
  const gap = 14;
  const films = stats.films || [];

  ctx.font = sans(28, 600);
  for (const film of films) {
    if (y > base(14.8)) break;
    const isCDC = Boolean(film.coupDeCoeur);
    const label = String(film.titre || '').slice(0, 34);
    const pw = Math.min(ctx.measureText(label).width + 44, maxW);
    if (x + pw > 167 + maxW && x > 167) {
      x = 167;
      y += pillH + gap;
    }
    ctx.save();
    roundedRect(ctx, x, y - pillH + 14, pw, pillH, pillH / 2);
    ctx.fillStyle = isCDC ? RED : INK;
    ctx.fill();
    write(ctx, label, x + 22, y - 4, sans(26, 600), { color: '#fbf9f4', max: pw - 44 });
    ctx.restore();
    x += pw + gap;
  }

  if (stats.rewatchSessionCount > 0) {
    write(
      ctx,
      `Dont ${stats.rewatchSessionCount} revisionnage${stats.rewatchSessionCount > 1 ? 's' : ''} — quand on aime, on ne compte pas.`,
      167,
      base(15.6),
      hand(52),
      { color: RED, max: maxW },
    );
  }
  return canvas;
}

/* PAGE 3 — Feuille de stats (sans salle, ni siège, ni prix) */
function statsSheetPage(data, side) {
  const { stats, scale, monthLabel } = data;
  const [canvas, ctx] = notebook(side);

  tilted(ctx, 152, 110, 848, 1110, 1.1, () => {
    shadow(ctx, 26, 14, 0.25);
    ctx.fillStyle = '#f3e9c9';
    ctx.fillRect(0, 0, 848, 1110);
    ctx.shadowColor = 'transparent';

    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.strokeRect(46, 46, 756, 84);
    write(ctx, 'FEUILLE DE STATS', 424, 102, typed(46, 700), { align: 'center' });
    write(ctx, monthLabel.toUpperCase(), 424, 178, typed(28, 700), { align: 'center', color: 'rgba(27,25,23,.55)' });

    const avg = stats.averageRating != null ? stats.averageRating.toFixed(1).replace('.', ',') : '—';
    const h = Math.floor((stats.averageDuration || 0) / 60);
    const m = String((stats.averageDuration || 0) % 60).padStart(2, '0');
    const rows = [
      ['SÉANCES', String(stats.totalFilms || 0)],
      ['FILMS UNIQUES', String(stats.uniqueFilmCount || 0)],
      ['NOTE MOYENNE', `${avg} / ${scale}`],
      [`NOTES ≥ ${Math.round(scale * 0.8)}`, String(stats.highStarCount || 0)],
      ['DURÉE MOYENNE', `${h} h ${m}`],
      ['PART EN VO', stats.voPercentage == null ? '—' : `${stats.voPercentage} %`],
    ];

    ctx.lineWidth = 2;
    rows.forEach(([label, value], i) => {
      const y = 216 + i * 96;
      ctx.strokeRect(46, y, 756, 96);
      ctx.strokeRect(46, y, 360, 96);
      write(ctx, label, 68, y + 58, typed(30, 700));
      write(ctx, value, 434, y + 60, serif(54), { color: i === 2 ? RED : INK, max: 340 });
    });

    const footerNote = stats.capucinesCount > 0
      ? `${stats.capucinesCount} film${stats.capucinesCount > 1 ? 's' : ''} en compétition aux Capucines`
      : 'Zéro info salle / prix : juste le cinéma.';
    write(ctx, footerNote, 424, 900, hand(52), { color: RED, align: 'center', max: 720 });
  });

  tape(ctx, 210, 114, 160, -34);
  tape(ctx, 930, 124, 160, 32);
  return canvas;
}

/* PAGE 4 — Genres & langues (masquée si < 3 genres) */
function genresPage(data, side) {
  const { stats } = data;
  const [canvas, ctx] = notebook(side);
  write(ctx, 'Mes genres', 167, base(2.1), serif(112));
  write(ctx, 'du mois', 167, base(3.15), serif(92), { color: RED });

  const genres = Object.entries(stats.genreDistribution || {}).sort((a, b) => b[1] - a[1]).slice(0, 5);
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
  const [canvas, ctx] = notebook(side);
  const topGenre = Object.entries(stats.genreDistribution || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || 'default';
  const archetype = getArchetype(topGenre, stats.averageRating || 0, scale);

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
  await Promise.all([
    serif(80), sans(30, 400), sans(30, 600), hand(52), typed(30), typed(30, 700),
  ].map((font) => document.fonts.load(font))).catch(() => {});

  const { stats } = data;
  const genreCount = Object.keys(stats.genreDistribution || {}).length;
  const builders = [
    (side) => coverPage(data, side),
  ];

  if ((stats.totalFilms || 0) >= 3) builders.push((side) => sessionsPage(data, side));
  if ((stats.ratedSessionCount || 0) >= 2) builders.push((side) => statsSheetPage(data, side));
  if (genreCount >= 3) builders.push((side) => genresPage(data, side));
  if (stats.bestMovie && stats.worstMovie && stats.bestMovie !== stats.worstMovie) {
    builders.push((side) => topFlopPage(data, side));
  }
  builders.push((side) => profileActionPage(data, side));

  return builders.map((build, i) => build(i % 2 ? 'right' : 'left'));
}