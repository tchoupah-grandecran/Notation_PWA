import { getPosterUrl } from './rankingData';

export const SLIDE_W = 1080;
export const SLIDE_H = 1350;

const COLORS = { top: '#E8B200', down: '#D64032' };
const DARK = '#0A0A0A', PAPER = '#F5F2EC', INK = '#181717';

const PODIUM_BUBBLES = {
  1: { fill: '#F2C12E', text: '#14120C', ring: 'rgba(255,244,196,0.65)' },
  2: { fill: '#D5DAE2', text: '#141619', ring: 'rgba(255,255,255,0.65)' },
  3: { fill: '#C97A44', text: '#17100B', ring: 'rgba(255,214,182,0.55)' },
};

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

/**
 * Dessine l'affiche sans la rogner (ratio d'origine conservé via Math.min),
 * centrée dans sa zone avec un fond sombre sobre.
 */
function uncroppedPoster(ctx, img, title, x, y, w, h, radius = 8) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();
  ctx.fillStyle = '#121215';
  ctx.fillRect(x, y, w, h);

  if (img?.width && img?.height) {
    const factor = Math.min(w / img.width, h / img.height);
    const drawW = img.width * factor;
    const drawH = img.height * factor;
    const drawX = x + (w - drawW) / 2;
    const drawY = y + (h - drawH) / 2;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.restore();
    return { drawX, drawY, drawW, drawH };
  }

  write(ctx, title, x + 10, y + h * 0.25, {
    font: sans(Math.max(15, Math.min(26, Math.round(w * 0.13))), 700),
    color: 'rgba(245,242,236,0.78)',
    maxWidth: w - 20,
    maxLines: 4,
    lineHeight: Math.max(19, Math.round(w * 0.16)),
  });
  ctx.restore();
  return { drawX: x, drawY: y, drawW: w, drawH: h };
}

/**
 * Dessine une bulle de classement (1 = Or, 2 = Argent, 3 = Bronze, autres = sombre)
 * dans le coin inférieur gauche de la zone d'affiche.
 */
function drawRankBubble(ctx, rank, x, y, w, h, compact = false) {
  const numericRank = Number(rank);
  const podium = PODIUM_BUBBLES[numericRank];
  const fill = podium ? podium.fill : 'rgba(14,14,17,0.88)';
  const textColor = podium ? podium.text : PAPER;
  const ringColor = podium ? podium.ring : 'rgba(245,242,236,0.25)';

  const radius = compact ? 22 : 30;
  const pad = compact ? 10 : 14;
  const cx = x + pad + radius;
  const cy = y + h - pad - radius;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();

  ctx.lineWidth = podium ? 2.5 : 1.5;
  ctx.strokeStyle = ringColor;
  ctx.stroke();

  const labelStr = `${rank}`;
  const fontSize = labelStr.length >= 2 ? (compact ? 19 : 25) : (compact ? 22 : 29);
  ctx.font = syne(fontSize, 800);
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelStr, cx, cy + 1);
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

function buildFluidFrescoPieces(pieceCount, rng) {
  const count = Math.max(1, Math.min(10, pieceCount));
  const pieces = [];

  const rows = count <= 4 ? 2 : count <= 7 ? 3 : 4;
  const rowH = SLIDE_H / rows;

  let idx = 0;
  for (let r = 0; r < rows && idx < count; r++) {
    const remainingRows = rows - r;
    const remainingItems = count - idx;
    const colsInRow = Math.max(1, Math.min(3, Math.ceil(remainingItems / remainingRows) + (rng() < 0.35 ? 1 : 0)));
    const actualCols = Math.min(colsInRow, remainingItems);

    const weights = Array.from({ length: actualCols }, () => 0.65 + rng() * 0.85);
    const wSum = weights.reduce((a, b) => a + b, 0);

    let cursorX = 0;
    for (let c = 0; c < actualCols && idx < count; c++) {
      const spanW = (weights[c] / wSum) * SLIDE_W;
      const centerX = cursorX + spanW * 0.5 + (rng() - 0.5) * 90;
      const centerY = (r + 0.5) * rowH + (rng() - 0.5) * 110;

      const rx = Math.max(240, spanW * (0.72 + rng() * 0.32));
      const ry = Math.max(260, rowH * (0.72 + rng() * 0.32));

      const phase1 = rng() * Math.PI * 2;
      const phase2 = rng() * Math.PI * 2;
      const freq1 = 2 + Math.floor(rng() * 2);
      const freq2 = 3 + Math.floor(rng() * 3);
      const amp1 = 0.12 + rng() * 0.12;
      const amp2 = 0.06 + rng() * 0.08;

      pieces.push({
        itemIndex: idx,
        cx: centerX,
        cy: centerY,
        rx,
        ry,
        phase1,
        phase2,
        freq1,
        freq2,
        amp1,
        amp2,
        borderWidth: 6,
      });

      cursorX += spanW;
      idx += 1;
    }
  }

  return pieces;
}

function traceWavyBlobPath(ctx, piece, scale = 1) {
  const steps = 48;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    const wave =
      1 +
      piece.amp1 * Math.sin(theta * piece.freq1 + piece.phase1) +
      piece.amp2 * Math.cos(theta * piece.freq2 + piece.phase2);
    const px = piece.cx + Math.cos(theta) * piece.rx * wave * scale;
    const py = piece.cy + Math.sin(theta) * piece.ry * wave * scale;
    pts.push({ x: px, y: py });
  }

  ctx.beginPath();
  for (let i = 0; i < pts.length - 1; i++) {
    const curr = pts[i];
    const next = pts[i + 1];
    const midX = (curr.x + next.x) * 0.5;
    const midY = (curr.y + next.y) * 0.5;
    if (i === 0) ctx.moveTo(midX, midY);
    else ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
  }
  ctx.closePath();
}

function drawFramedOrganicPiece(ctx, piece, img, title) {
  ctx.save();
  traceWavyBlobPath(ctx, piece, 1);
  ctx.clip();

  const bx = Math.max(0, Math.floor(piece.cx - piece.rx * 1.35));
  const by = Math.max(0, Math.floor(piece.cy - piece.ry * 1.35));
  const bw = Math.min(SLIDE_W - bx, Math.ceil(piece.rx * 2.7));
  const bh = Math.min(SLIDE_H - by, Math.ceil(piece.ry * 2.7));

  bleedPoster(ctx, img, title, bx, by, Math.max(1, bw), Math.max(1, bh), {
    fontSize: 42,
    maxLines: 3,
    lineHeight: 44,
  });

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = piece.borderWidth * 2;
  ctx.strokeStyle = DARK;
  traceWavyBlobPath(ctx, piece, 1);
  ctx.stroke();

  ctx.restore();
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
    const pieces = buildFluidFrescoPieces(pieceCount, rng);
    pieces.forEach((piece) => {
      const item = items[piece.itemIndex];
      const img = imgs[piece.itemIndex];
      if (item) {
        drawFramedOrganicPiece(ctx, piece, img, item.film.titre);
      }
    });
  }

  const readability = ctx.createLinearGradient(0, 0, SLIDE_W * 0.88, SLIDE_H * 0.72);
  readability.addColorStop(0, 'rgba(10,10,10,0.72)');
  readability.addColorStop(0.55, 'rgba(10,10,10,0.34)');
  readability.addColorStop(1, 'rgba(10,10,10,0.08)');
  ctx.fillStyle = readability;
  ctx.fillRect(0, 0, SLIDE_W, SLIDE_H);

  ctx.fillStyle = accent;
  ctx.fillRect(64, 70, 62, 6);

  label(ctx, 'MON ANNÉE CINÉ', 64, 112, PAPER);
  write(ctx, String(year), 62, 220, { font: serif(248), color: accent, maxWidth: 950, lineHeight: 236 });
  write(ctx, title, 64, 480, { font: serif(164), color: PAPER, maxWidth: 950 });
  label(ctx, subtitle, 66, 680, PAPER);
}

function drawRecapSlide(ctx, slide, imgs, meta) {
  const { list, year, count } = meta;
  const items = slide.items || [];
  const totalItems = items.length;
  const title = `${list === 'top' ? 'TOP' : 'DOWN'} ${count}  •  ${year}`;

  write(ctx, title, 32, 76, { font: serif(88), color: PAPER, maxWidth: SLIDE_W - 64, lineHeight: 92 });

  if (totalItems === 0) return;

  const columns = totalItems <= 4 ? 2 : totalItems <= 6 ? 3 : 5;
  const rows = Math.ceil(totalItems / columns);

  const areaX = 0;
  const areaW = SLIDE_W;
  const areaTop = 182;
  const areaBottom = 1266;
  const areaH = areaBottom - areaTop;

  const gapX = columns === 5 ? 6 : 10;
  const gapY = rows > 1 ? 8 : 0;

  const cellW = Math.floor((areaW - (columns - 1) * gapX) / columns);
  const cellH = Math.floor((areaH - (rows - 1) * gapY) / rows);
  const compact = columns >= 5;

  items.forEach((item, i) => {
    const col = i % columns;
    const row = Math.floor(i / columns);
    const x = areaX + col * (cellW + gapX);
    const y = areaTop + row * (cellH + gapY);

    const { drawX, drawY, drawW, drawH } = uncroppedPoster(ctx, imgs[i], item.film.titre, x, y, cellW, cellH, compact ? 6 : 10);
    drawRankBubble(ctx, item.rank, drawX, drawY, drawW, drawH, compact);
  });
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
  const { list, year, stats, cta } = meta;
  const accent = COLORS[list] || COLORS.top;
  const canvas = document.createElement('canvas');
  canvas.width = SLIDE_W;
  canvas.height = SLIDE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas indisponible');

  const isFullBleed = slide.type === 'solo' || slide.type === 'pair' || slide.type === 'cover';
  const paper = !isFullBleed && slide.type === 'stats';

  if (!isFullBleed) base(ctx, paper, accent);

  const imgs = await Promise.all((slide.items || []).map((item) => loadPoster(item.film.affiche)));

  if (slide.type === 'cover') {
    drawCoverSlide(ctx, slide, imgs, meta);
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
    drawRecapSlide(ctx, slide, imgs, meta);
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