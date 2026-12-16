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
 * Construit un maillage organique (grille déformée avec arêtes courbes partagées)
 * afin que chaque pièce ait une forme libre et que toutes s'emboîtent sans trou.
 */
function buildOrganicPuzzleMesh(pieceCount, rng) {
  const count = Math.max(1, Math.min(10, pieceCount));
  const rows = count <= 3 ? 2 : count <= 6 ? 3 : 4;
  const cols = count === 1 ? 1 : count <= 4 ? 2 : 3;

  const colWeights = Array.from({ length: cols }, () => 0.72 + rng() * 0.65);
  const rowWeights = Array.from({ length: rows }, () => 0.74 + rng() * 0.58);
  const colSum = colWeights.reduce((a, b) => a + b, 0);
  const rowSum = rowWeights.reduce((a, b) => a + b, 0);

  const baseX = [0];
  let accX = 0;
  for (let c = 0; c < cols; c++) {
    accX += (colWeights[c] / colSum) * SLIDE_W;
    baseX.push(c === cols - 1 ? SLIDE_W : Math.round(accX));
  }

  const baseY = [0];
  let accY = 0;
  for (let r = 0; r < rows; r++) {
    accY += (rowWeights[r] / rowSum) * SLIDE_H;
    baseY.push(r === rows - 1 ? SLIDE_H : Math.round(accY));
  }

  // Points de contrôle déformés (les bords extérieurs restent calés sur 0, SLIDE_W, SLIDE_H)
  const points = Array.from({ length: rows + 1 }, (_, r) =>
    Array.from({ length: cols + 1 }, (__, c) => {
      const px = baseX[c];
      const py = baseY[r];
      const isEdgeX = c === 0 || c === cols;
      const isEdgeY = r === 0 || r === rows;
      const jitterX = isEdgeX ? 0 : (rng() - 0.5) * 150;
      const jitterY = isEdgeY ? 0 : (rng() - 0.5) * 150;
      return { x: px + jitterX, y: py + jitterY };
    })
  );

  // Arêtes horizontales partagées entre (r, c) -> (r, c+1)
  const hEdges = Array.from({ length: rows + 1 }, (_, r) =>
    Array.from({ length: cols }, (__, c) => {
      const p1 = points[r][c];
      const p2 = points[r][c + 1];
      const isOuter = r === 0 || r === rows;
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const amp = isOuter ? 0 : (rng() - 0.5) * 95;
      const mx = (p1.x + p2.x) * 0.5 + nx * amp;
      const my = (p1.y + p2.y) * 0.5 + ny * amp;
      return { cx: mx, cy: my };
    })
  );

  // Arêtes verticales partagées entre (r, c) -> (r+1, c)
  const vEdges = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols + 1 }, (__, c) => {
      const p1 = points[r][c];
      const p2 = points[r + 1][c];
      const isOuter = c === 0 || c === cols;
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const amp = isOuter ? 0 : (rng() - 0.5) * 95;
      const mx = (p1.x + p2.x) * 0.5 + nx * amp;
      const my = (p1.y + p2.y) * 0.5 + ny * amp;
      return { cx: mx, cy: my };
    })
  );

  // On construit les cellules puis on fusionne éventuellement quelques cellules voisines
  // pour atteindre exactement le nombre de films voulu (jusqu'à 10) avec tailles variables.
  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      cells.push({ r0: r, r1: r + 1, c0: c, c1: c + 1, merged: false });
    }
  }

  while (cells.length > count) {
    let mergedOne = false;
    for (let i = 0; i < cells.length; i++) {
      const a = cells[i];
      if (a.merged) continue;
      // Cherche un voisin horizontal de même hauteur
      const rightIdx = cells.findIndex(
        (b, j) => j !== i && !b.merged && b.r0 === a.r0 && b.r1 === a.r1 && b.c0 === a.c1
      );
      if (rightIdx !== -1 && rng() < 0.7) {
        const b = cells[rightIdx];
        cells[i] = { r0: a.r0, r1: a.r1, c0: a.c0, c1: b.c1, merged: false };
        cells.splice(rightIdx, 1);
        mergedOne = true;
        break;
      }
      // Sinon cherche un voisin vertical de même largeur
      const downIdx = cells.findIndex(
        (b, j) => j !== i && !b.merged && b.c0 === a.c0 && b.c1 === a.c1 && b.r0 === a.r1
      );
      if (downIdx !== -1) {
        const b = cells[downIdx];
        cells[i] = { r0: a.r0, r1: b.r1, c0: a.c0, c1: a.c1, merged: false };
        cells.splice(downIdx, 1);
        mergedOne = true;
        break;
      }
    }
    if (!mergedOne) break;
  }

  const traceCellPath = (ctx, cell) => {
    const { r0, r1, c0, c1 } = cell;
    ctx.beginPath();

    // Bord haut : de (r0, c0) vers (r0, c1)
    ctx.moveTo(points[r0][c0].x, points[r0][c0].y);
    for (let c = c0; c < c1; c++) {
      const edge = hEdges[r0][c];
      const next = points[r0][c + 1];
      ctx.quadraticCurveTo(edge.cx, edge.cy, next.x, next.y);
    }

    // Bord droit : de (r0, c1) vers (r1, c1)
    for (let r = r0; r < r1; r++) {
      const edge = vEdges[r][c1];
      const next = points[r + 1][c1];
      ctx.quadraticCurveTo(edge.cx, edge.cy, next.x, next.y);
    }

    // Bord bas : de (r1, c1) vers (r1, c0)
    for (let c = c1 - 1; c >= c0; c--) {
      const edge = hEdges[r1][c];
      const next = points[r1][c];
      ctx.quadraticCurveTo(edge.cx, edge.cy, next.x, next.y);
    }

    // Bord gauche : de (r1, c0) vers (r0, c0)
    for (let r = r1 - 1; r >= r0; r--) {
      const edge = vEdges[r][c0];
      const next = points[r][c0];
      ctx.quadraticCurveTo(edge.cx, edge.cy, next.x, next.y);
    }

    ctx.closePath();
  };

  return cells.slice(0, count).map((cell, idx) => {
    const minX = Math.min(...Array.from({ length: cell.r1 - cell.r0 + 1 }, (_, dr) => points[cell.r0 + dr][cell.c0].x));
    const maxX = Math.max(...Array.from({ length: cell.r1 - cell.r0 + 1 }, (_, dr) => points[cell.r0 + dr][cell.c1].x));
    const minY = Math.min(...Array.from({ length: cell.c1 - cell.c0 + 1 }, (_, dc) => points[cell.r0][cell.c0 + dc].y));
    const maxY = Math.max(...Array.from({ length: cell.c1 - cell.c0 + 1 }, (_, dc) => points[cell.r1][cell.c0 + dc].y));
    return {
      itemIndex: idx,
      bounds: {
        x: Math.floor(minX - 60),
        y: Math.floor(minY - 60),
        w: Math.ceil(maxX - minX + 120),
        h: Math.ceil(maxY - minY + 120),
      },
      trace: (targetCtx) => traceCellPath(targetCtx, cell),
    };
  });
}

function drawPuzzlePiece(ctx, piece, img, title) {
  const { x, y, w, h } = piece.bounds;
  const off = document.createElement('canvas');
  off.width = Math.max(1, w);
  off.height = Math.max(1, h);
  const octx = off.getContext('2d');
  if (!octx) return;

  octx.save();
  octx.translate(-x, -y);
  piece.trace(octx);
  octx.clip();

  bleedPoster(octx, img, title, x, y, w, h, {
    fontSize: Math.min(44, Math.max(24, Math.round(w * 0.075))),
    maxLines: 3,
    lineHeight: 40,
  });

  // Léger fondu de couture le long de la frontière de la pièce pour adoucir les jonctions
  octx.lineJoin = 'round';
  octx.lineWidth = 26;
  octx.strokeStyle = 'rgba(10,10,10,0.22)';
  piece.trace(octx);
  octx.stroke();

  octx.lineWidth = 10;
  octx.strokeStyle = 'rgba(10,10,10,0.42)';
  piece.trace(octx);
  octx.stroke();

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
    const pieces = buildOrganicPuzzleMesh(pieceCount, rng);
    pieces.forEach((piece) => {
      const item = items[piece.itemIndex];
      const img = imgs[piece.itemIndex];
      if (item) {
        drawPuzzlePiece(ctx, piece, img, item.film.titre);
      }
    });
  }

  // Dégradé ciblé pour la lisibilité du titre tout en laissant les affiches du puzzle nettes
  const readability = ctx.createLinearGradient(0, 0, SLIDE_W * 0.92, SLIDE_H * 0.78);
  readability.addColorStop(0, 'rgba(10,10,10,0.8)');
  readability.addColorStop(0.55, 'rgba(10,10,10,0.46)');
  readability.addColorStop(1, 'rgba(10,10,10,0.14)');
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