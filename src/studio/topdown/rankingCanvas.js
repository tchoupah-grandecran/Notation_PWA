import { getPosterUrl } from './rankingData';

export const SLIDE_W = 1080;
export const SLIDE_H = 1350;

const COLORS = { top: '#E8B200', down: '#D64032' };
const DARK = '#0A0A0A', PAPER = '#F5F2EC', INK = '#181717';

const serif = (n) => `italic 400 ${n}px "Instrument Serif", Georgia, serif`;
const sans = (n, weight = 500) => `${weight} ${n}px "DM Sans", Arial, sans-serif`;
const syne = (n, weight = 800) => `${weight} ${n}px "Syne", Arial, sans-serif`;

const loadPoster = (path) => new Promise((resolve) => {
  if (!path) return resolve(null);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = getPosterUrl(path);
});

function createRng(seedInput) {
  let h = 2166136261;
  const str = String(seedInput ?? 'cinema');
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function write(ctx, input, x, y, options = {}) {
  const { font = sans(36), color = PAPER, maxWidth = 920, lineHeight = 48, maxLines = 3, align = 'left' } = options;
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  const words = String(input ?? '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines = [];
  let row = '';
  for (const word of words) {
    const candidate = row ? `${row} ${word}` : word;
    if (row && ctx.measureText(candidate).width > maxWidth) {
      lines.push(row);
      row = word;
    } else row = candidate;
  }
  if (row) lines.push(row);
  const out = lines.slice(0, maxLines);
  if (lines.length > maxLines && out.length) out[out.length - 1] += '…';
  out.forEach((line, index) => {
    let clipped = line;
    while (ctx.measureText(clipped).width > maxWidth && clipped.length > 2) clipped = `${clipped.slice(0, -2)}…`;
    ctx.fillText(clipped, x, y + index * lineHeight);
  });
  return y + out.length * lineHeight;
}

function image(ctx, img, title, x, y, w, h, radius = 14) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();
  ctx.fillStyle = '#252428';
  ctx.fillRect(x, y, w, h);
  if (img) {
    const factor = Math.max(w / img.width, h / img.height);
    ctx.drawImage(img, x + (w - img.width * factor) / 2, y + (h - img.height * factor) / 2, img.width * factor, img.height * factor);
  } else write(ctx, title, x + 20, y + h / 2 - 35, { font: sans(30, 700), maxWidth: w - 40, maxLines: 3, lineHeight: 36 });
  ctx.restore();
}

function bleedPoster(ctx, img, title, x, y, w, h, options = {}) {
  const { fontSize = 36, maxLines = 3, lineHeight = 42 } = options;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = '#141417';
  ctx.fillRect(x, y, w, h);
  if (img?.width && img?.height) {
    const factor = Math.max(w / img.width, h / img.height);
    const drawW = img.width * factor;
    const drawH = img.height * factor;
    ctx.drawImage(img, x + (w - drawW) / 2, y + (h - drawH) / 2, drawW, drawH);
  } else {
    write(ctx, title, x + 32, y + h * 0.32, {
      font: sans(fontSize, 700),
      color: 'rgba(245,242,236,0.72)',
      maxWidth: w - 64,
      maxLines,
      lineHeight,
    });
  }
  ctx.restore();
}

function bottomScrim(ctx, x, y, w, h, scrimStart = 0.36, maxAlpha = 0.94) {
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, 'rgba(10,10,10,0)');
  grad.addColorStop(scrimStart, 'rgba(10,10,10,0.22)');
  grad.addColorStop(0.74, `rgba(10,10,10,${(maxAlpha * 0.72).toFixed(2)})`);
  grad.addColorStop(1, `rgba(10,10,10,${maxAlpha.toFixed(2)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
}

const ratingLabel = (value) => value == null ? 'Sans note' : `${String(value).replace('.', ',')}/5`;

function label(ctx, text, x, y, color) {
  write(ctx, text, x, y, { font: sans(25, 700), color, maxWidth: 900, lineHeight: 35 });
}

function base(ctx, paper, accent) {
  ctx.fillStyle = paper ? PAPER : DARK;
  ctx.fillRect(0, 0, SLIDE_W, SLIDE_H);
  ctx.fillStyle = accent;
  ctx.fillRect(64, 70, 62, 6);
}

function footer(ctx, list, year, paper, overlay = false) {
  if (overlay) {
    const grad = ctx.createLinearGradient(0, SLIDE_H - 135, 0, SLIDE_H);
    grad.addColorStop(0, 'rgba(10,10,10,0)');
    grad.addColorStop(1, 'rgba(10,10,10,0.88)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, SLIDE_H - 135, SLIDE_W, 135);
    ctx.fillStyle = 'rgba(245,242,236,0.22)';
    ctx.fillRect(64, 1275, 952, 1);
    label(ctx, `${list.toUpperCase()}  •  ${year}`, 64, 1294, 'rgba(245,242,236,0.78)');
    return;
  }
  const textColor = paper ? '#66615B' : '#98949A';
  ctx.fillStyle = paper ? 'rgba(24,23,23,0.13)' : 'rgba(245,242,236,0.17)';
  ctx.fillRect(64, 1275, 952, 1);
  label(ctx, `${list.toUpperCase()}  •  ${year}`, 64, 1294, textColor);
}

/**
 * Construit un maillage organique décalé (sans alignement en grille) avec
 * des frontières courbes et un fondu progressif sur les côtés en contact.
 */
function buildOrganicFresco(pieceCount, rng) {
  const count = Math.max(1, Math.min(10, pieceCount));
  const rowCount = count <= 3 ? 2 : count <= 7 ? 3 : 4;

  const rowWeights = Array.from({ length: rowCount }, () => 0.72 + rng() * 0.58);
  const rowSum = rowWeights.reduce((a, b) => a + b, 0);

  const yStops = [0];
  let accY = 0;
  for (let r = 0; r < rowCount; r++) {
    accY += (rowWeights[r] / rowSum) * SLIDE_H;
    yStops.push(r === rowCount - 1 ? SLIDE_H : Math.round(accY));
  }

  // Chaque bande a son propre découpage horizontal décalé (pas de colonnes fixes)
  let remaining = count;
  const bands = [];
  for (let r = 0; r < rowCount; r++) {
    const rowsLeft = rowCount - r;
    const maxCols = Math.min(3, remaining - (rowsLeft - 1));
    const minCols = Math.max(1, Math.ceil(remaining / rowsLeft) - (rowsLeft > 1 ? 1 : 0));
    const cols = rowsLeft === 1 ? remaining : Math.min(maxCols, Math.max(minCols, rng() < 0.55 ? 3 : 2));
    remaining -= cols;

    const colWeights = Array.from({ length: cols }, () => 0.65 + rng() * 0.75);
    const colSum = colWeights.reduce((a, b) => a + b, 0);
    const xStops = [0];
    let accX = 0;
    for (let c = 0; c < cols; c++) {
      accX += (colWeights[c] / colSum) * SLIDE_W;
      // Décale légèrement les points intérieurs pour casser l'alignement vertical
      const jitter = c === cols - 1 ? 0 : (rng() - 0.5) * 90;
      xStops.push(c === cols - 1 ? SLIDE_W : Math.max(140, Math.min(SLIDE_W - 140, Math.round(accX + jitter))));
    }

    bands.push({
      r,
      y0: yStops[r],
      y1: yStops[r + 1],
      cols,
      xStops,
      waveYTop: r === 0 ? 0 : (rng() - 0.5) * 90,
      waveYBot: r === rowCount - 1 ? 0 : (rng() - 0.5) * 90,
    });
  }

  const pieces = [];
  let idx = 0;
  bands.forEach((band) => {
    for (let c = 0; c < band.cols; c++) {
      if (idx >= count) break;
      const x0 = band.xStops[c];
      const x1 = band.xStops[c + 1];
      const hasLeft = c > 0;
      const hasRight = c < band.cols - 1;
      const hasTop = band.r > 0;
      const hasBottom = band.r < rowCount - 1;

      const bleed = 95;
      const bx0 = hasLeft ? Math.max(0, x0 - bleed) : 0;
      const bx1 = hasRight ? Math.min(SLIDE_W, x1 + bleed) : SLIDE_W;
      const by0 = hasTop ? Math.max(0, band.y0 - bleed) : 0;
      const by1 = hasBottom ? Math.min(SLIDE_H, band.y1 + bleed) : SLIDE_H;

      const curveXTop = (rng() - 0.5) * 70;
      const curveXBot = (rng() - 0.5) * 70;
      const curveYLeft = (rng() - 0.5) * 70;
      const curveYRight = (rng() - 0.5) * 70;

      pieces.push({
        itemIndex: idx,
        bounds: { x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0 },
        core: { x0, y0: band.y0, x1, y1: band.y1 },
        curves: { curveXTop, curveXBot, curveYLeft, curveYRight },
        fade: {
          left: hasLeft ? 130 : 0,
          right: hasRight ? 130 : 0,
          top: hasTop ? 130 : 0,
          bottom: hasBottom ? 130 : 0,
        },
      });
      idx += 1;
    }
  });

  return pieces;
}

function drawOrganicPiece(ctx, piece, img, title) {
  const { x, y, w, h } = piece.bounds;
  const { x0, y0, x1, y1 } = piece.core;
  const { curveXTop, curveXBot, curveYLeft, curveYRight } = piece.curves;

  const off = document.createElement('canvas');
  off.width = Math.max(1, Math.round(w));
  off.height = Math.max(1, Math.round(h));
  const octx = off.getContext('2d');
  if (!octx) return;

  // Dessine l'affiche nette sur toute la zone débordante de la pièce
  bleedPoster(octx, img, title, 0, 0, off.width, off.height, {
    fontSize: Math.min(44, Math.max(24, Math.round(off.width * 0.075))),
    maxLines: 3,
    lineHeight: 40,
  });

  // Applique un masque progressif sur les bords qui rencontrent d'autres affiches
  octx.save();
  octx.globalCompositeOperation = 'destination-out';

  const lx0 = x0 - x;
  const lx1 = x1 - x;
  const ly0 = y0 - y;
  const ly1 = y1 - y;

  if (piece.fade.left > 0) {
    const span = piece.fade.left;
    const g = octx.createLinearGradient(lx0 - span * 0.4, 0, lx0 + span * 0.65, 0);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = g;
    octx.fillRect(0, 0, lx0 + span * 0.65 + Math.abs(curveYLeft), off.height);
  }

  if (piece.fade.right > 0) {
    const span = piece.fade.right;
    const g = octx.createLinearGradient(lx1 + span * 0.4, 0, lx1 - span * 0.65, 0);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = g;
    octx.fillRect(lx1 - span * 0.65 - Math.abs(curveYRight), 0, off.width, off.height);
  }

  if (piece.fade.top > 0) {
    const span = piece.fade.top;
    const g = octx.createLinearGradient(0, ly0 - span * 0.4, 0, ly0 + span * 0.65);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = g;
    octx.fillRect(0, 0, off.width, ly0 + span * 0.65 + Math.abs(curveXTop));
  }

  if (piece.fade.bottom > 0) {
    const span = piece.fade.bottom;
    const g = octx.createLinearGradient(0, ly1 + span * 0.4, 0, ly1 - span * 0.65);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = g;
    octx.fillRect(0, ly1 - span * 0.65 - Math.abs(curveXBot), off.width, off.height);
  }

  octx.restore();
  ctx.drawImage(off, x, y);
}

function drawCoverSlide(ctx, slide, imgs, meta) {
  const { list, year, count, accent } = meta;
  const title = `${list === 'top' ? 'TOP' : 'DOWN'} ${count}`;
  const subtitle = list === 'top' ? 'MES FILMS PRÉFÉRÉS' : 'MES PLUS GRANDES DÉCEPTIONS';

  ctx.fillStyle = DARK;
  ctx.fillRect(0, 0, SLIDE_W, SLIDE_H);

  const items = slide.items || [];
  const pieceCount = Math.min(10, items.length);
  const seedKey = `${list}:${year}:${count}:${pieceCount}:${items.slice(0, pieceCount).map((it) => it.film?.titre || it.rank).join('|')}`;
  const rng = createRng(seedKey);

  if (pieceCount > 0) {
    const pieces = buildOrganicFresco(pieceCount, rng);
    pieces.forEach((piece) => {
      const item = items[piece.itemIndex];
      const img = imgs[piece.itemIndex];
      if (item) {
        drawOrganicPiece(ctx, piece, img, item.film.titre);
      }
    });
  }

  // Voile progressif pour garder la typographie bien lisible sans noyer la fresque
  const readability = ctx.createLinearGradient(0, 0, SLIDE_W * 0.92, SLIDE_H * 0.78);
  readability.addColorStop(0, 'rgba(10,10,10,0.82)');
  readability.addColorStop(0.55, 'rgba(10,10,10,0.48)');
  readability.addColorStop(1, 'rgba(10,10,10,0.16)');
  ctx.fillStyle = readability;
  ctx.fillRect(0, 0, SLIDE_W, SLIDE_H);

  ctx.fillStyle = accent;
  ctx.fillRect(64, 70, 62, 6);

  label(ctx, 'MON ANNÉE CINÉ', 64, 112, PAPER);
  write(ctx, String(year), 62, 220, { font: serif(248), color: accent, maxWidth: 950, lineHeight: 236 });
  write(ctx, title, 64, 480, { font: serif(164), color: PAPER, maxWidth: 950 });
  label(ctx, subtitle, 66, 680, PAPER);
}

function drawSoloSlide(ctx, slide, img, accent) {
  const item = slide.items[0];
  bleedPoster(ctx, img, item.film.titre, 0, 0, SLIDE_W, SLIDE_H, { fontSize: 54, maxLines: 4, lineHeight: 62 });
  bottomScrim(ctx, 0, 0, SLIDE_W, SLIDE_H, 0.34, 0.95);

  const ratingText = ratingLabel(item.film.rating);
  const ratingY = 1212;
  const titleFont = serif(slide.feature ? 96 : 82);
  const titleLine = slide.feature ? 98 : 84;
  const rankFont = serif(slide.feature ? 184 : 156);
  const rankLine = slide.feature ? 176 : 150;

  ctx.save();
  ctx.font = titleFont;
  const words = String(item.film.titre ?? '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines = [];
  let row = '';
  for (const word of words) {
    const candidate = row ? `${row} ${word}` : word;
    if (row && ctx.measureText(candidate).width > 952) {
      lines.push(row);
      row = word;
    } else row = candidate;
  }
  if (row) lines.push(row);
  const titleCount = Math.min(lines.length, 2);
  ctx.restore();

  const titleHeight = titleCount * titleLine;
  const titleY = ratingY - 14 - titleHeight;
  const rankY = titleY - 8 - rankLine;

  write(ctx, `#${item.rank}`, 64, rankY, { font: rankFont, color: accent, maxWidth: 952, lineHeight: rankLine });
  write(ctx, item.film.titre, 64, titleY, { font: titleFont, color: PAPER, maxWidth: 952, maxLines: 2, lineHeight: titleLine });
  write(ctx, ratingText, 64, ratingY, { font: sans(33, 700), color: accent, maxWidth: 952 });
}

function drawPairColumn(ctx, item, img, x, accent) {
  const colW = SLIDE_W / 2;
  const padX = 34;
  const innerW = colW - padX * 2;

  bleedPoster(ctx, img, item.film.titre, x, 0, colW, SLIDE_H, { fontSize: 36, maxLines: 4, lineHeight: 42 });
  bottomScrim(ctx, x, 0, colW, SLIDE_H, 0.42, 0.96);

  const ratingY = 1196;
  const titleFont = sans(42, 700);
  const titleLine = 46;
  const rankFont = serif(112);
  const rankLine = 106;

  ctx.save();
  ctx.font = titleFont;
  const words = String(item.film.titre ?? '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines = [];
  let row = '';
  for (const word of words) {
    const candidate = row ? `${row} ${word}` : word;
    if (row && ctx.measureText(candidate).width > innerW) {
      lines.push(row);
      row = word;
    } else row = candidate;
  }
  if (row) lines.push(row);
  const titleCount = Math.min(lines.length, 3);
  ctx.restore();

  const titleHeight = titleCount * titleLine;
  const titleY = ratingY - 12 - titleHeight;
  const rankY = titleY - 6 - rankLine;

  write(ctx, `#${item.rank}`, x + padX, rankY, { font: rankFont, color: accent, maxWidth: innerW, lineHeight: rankLine });
  write(ctx, item.film.titre, x + padX, titleY, { font: titleFont, color: PAPER, maxWidth: innerW, maxLines: 3, lineHeight: titleLine });
  write(ctx, ratingLabel(item.film.rating), x + padX, ratingY, { font: sans(29, 700), color: accent, maxWidth: innerW });
}

async function draw(slide, meta) {
  const { list, year, stats, count, cta } = meta;
  const accent = COLORS[list] || COLORS.top;
  const canvas = document.createElement('canvas');
  canvas.width = SLIDE_W;
  canvas.height = SLIDE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas indisponible');

  const isFullBleed = slide.type === 'solo' || slide.type === 'pair' || slide.type === 'cover';
  const paper = !isFullBleed && (slide.type === 'stats' || slide.type === 'recap');

  if (!isFullBleed) base(ctx, paper, accent);

  const imgs = await Promise.all((slide.items || []).map((item) => loadPoster(item.film.affiche)));
  const title = `${list === 'top' ? 'TOP' : 'DOWN'} ${count}`;

  if (slide.type === 'cover') {
    drawCoverSlide(ctx, slide, imgs, { list, year, count, accent });
  } else if (slide.type === 'stats') {
    write(ctx, `${year} en chiffres`, 64, 140, { font: serif(110), color: INK, maxWidth: 945 });
    const blocks = [
      { number: String(stats.total), text: 'FILMS UNIQUES VUS' },
      { number: stats.average == null ? '—' : `${stats.average.toFixed(1).replace('.', ',')}/5`, text: `NOTE MOYENNE • ${stats.rated} FILMS NOTÉS` },
      { number: String(list === 'top' ? stats.top : stats.down), text: list === 'top' ? 'FILMS NOTÉS ≥ 4/5' : 'FILMS NOTÉS ≤ 2/5' },
    ];
    blocks.forEach((block, i) => {
      const y = 330 + i * 295;
      write(ctx, block.number, 68, y, { font: syne(112), color: INK, maxWidth: 925 });
      label(ctx, block.text, 72, y + 128, '#544F4C');
    });
  } else if (slide.type === 'pair') {
    const colW = SLIDE_W / 2;
    slide.items.slice(0, 2).forEach((item, i) => drawPairColumn(ctx, item, imgs[i], i * colW, accent));
    ctx.fillStyle = 'rgba(245,242,236,0.22)';
    ctx.fillRect(colW - 1, 0, 2, SLIDE_H);
  } else if (slide.type === 'solo') {
    drawSoloSlide(ctx, slide, imgs[0], accent);
  } else if (slide.type === 'note') {
    const item = slide.items[0];
    write(ctx, `#${item.rank} • ${item.film.titre}`, 65, 145, { font: serif(85), color: accent, maxWidth: 930, maxLines: 3, lineHeight: 90 });
    write(ctx, item.comment, 65, 520, { font: sans(52), color: PAPER, maxWidth: 940, maxLines: 10, lineHeight: 72 });
  } else if (slide.type === 'recap') {
    write(ctx, `${title} de ${year}`, 64, 124, { font: serif(108), color: INK, maxWidth: 950 });
    const columns = slide.items.length <= 4 ? 2 : slide.items.length <= 6 ? 3 : 5;
    const rows = Math.ceil(slide.items.length / columns);
    const gap = columns === 5 ? 14 : 23;
    const width = Math.floor((945 - (columns - 1) * gap) / columns);
    const h = Math.min(columns === 5 ? 286 : 340, Math.floor((940 - (rows - 1) * 70) / rows) - 55);
    slide.items.forEach((item, i) => {
      const x = 66 + (i % columns) * (width + gap);
      const y = 315 + Math.floor(i / columns) * (h + 80);
      image(ctx, imgs[i], item.film.titre, x, y, width, h);
      write(ctx, `#${item.rank}`, x, y + h + 10, { font: serif(43), color: accent, maxWidth: width });
    });
  } else if (slide.type === 'cta') {
    label(ctx, 'ET TOI ?', 65, 165, accent);
    write(
      ctx,
      cta || (list === 'top' ? 'Et toi, quel film a marqué ton année ?' : 'Et toi, ta plus grande déception ?'),
      65,
      430,
      { font: serif(116), color: PAPER, maxWidth: 940, maxLines: 5, lineHeight: 122 }
    );
  }

  footer(ctx, list, year, paper, isFullBleed);
  return canvas;
}

export async function renderSlides(slides, meta) {
  await Promise.all([serif(40), sans(40), sans(40, 700), syne(40)].map((font) => document.fonts.load(font)));
  const files = [];
  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    const withIndex = slide.type === 'pair' ? { ...slide, pairIndex: slides.slice(0, i).filter((s) => s.type === 'pair').length } : slide;
    const canvas = await draw(withIndex, meta);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error(`Échec rendu slide ${i + 1}`);
    files.push(new File([blob], `${meta.list.toUpperCase()}_${meta.year}_${String(i + 1).padStart(2, '0')}.png`, { type: 'image/png' }));
  }
  return files;
}