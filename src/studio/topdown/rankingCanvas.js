import { getPosterUrl } from './rankingData';

export const SLIDE_W = 1080;
export const SLIDE_H = 1350;

const COLORS = { top: '#E8B200', down: '#D64032', stats: '#E8B200' };
const DARK = '#0A0A0A', PAPER = '#F5F2EC';

const PODIUM_BUBBLES = {
  1: { fill: '#F2C12E', text: '#14120C', ring: 'rgba(255,244,196,0.72)' },
  2: { fill: '#D5DAE2', text: '#141619', ring: 'rgba(255,255,255,0.72)' },
  3: { fill: '#C97A44', text: '#17100B', ring: 'rgba(255,214,182,0.62)' },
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
 * Dessine une affiche à hauteur normalisée `fixedH` en conservant son ratio
 * d'origine sans crop, centrée dans sa cellule `x, y, cellW, fixedH`.
 */
function normalizedPoster(ctx, img, title, x, y, cellW, fixedH, radius = 8) {
  const aspect = img?.width && img?.height ? img.width / img.height : 2 / 3;
  let drawH = fixedH;
  let drawW = Math.round(drawH * aspect);

  if (drawW > cellW) {
    drawW = cellW;
    drawH = Math.round(drawW / aspect);
  }

  const drawX = x + Math.round((cellW - drawW) / 2);
  const drawY = y + Math.round((fixedH - drawH) / 2);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(drawX, drawY, drawW, drawH, radius);
  ctx.clip();
  ctx.fillStyle = '#141418';
  ctx.fillRect(drawX, drawY, drawW, drawH);

  if (img?.width && img?.height) {
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
  } else {
    write(ctx, title, drawX + 10, drawY + drawH * 0.24, {
      font: sans(Math.max(15, Math.min(26, Math.round(drawW * 0.13))), 700),
      color: 'rgba(245,242,236,0.78)',
      maxWidth: drawW - 20,
      maxLines: 4,
      lineHeight: Math.max(19, Math.round(drawW * 0.16)),
    });
  }

  ctx.restore();
  return { drawX, drawY, drawW, drawH };
}

/**
 * Bulle de classement en police Serif (1 = Or, 2 = Argent, 3 = Bronze)
 * placée dans le coin inférieur gauche de l'affiche.
 */
function drawRankBubble(ctx, rank, x, y, w, h, tier = 'small') {
  const numericRank = Number(rank);
  const podium = PODIUM_BUBBLES[numericRank];
  const fill = podium ? podium.fill : 'rgba(14,14,17,0.88)';
  const textColor = podium ? podium.text : PAPER;
  const ringColor = podium ? podium.ring : 'rgba(245,242,236,0.28)';

  const radius = tier === 'large' ? 35 : tier === 'medium' ? 27 : 22;
  const pad = tier === 'large' ? 14 : 10;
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
  const fontSize =
    tier === 'large'
      ? (labelStr.length >= 2 ? 34 : 42)
      : tier === 'medium'
        ? (labelStr.length >= 2 ? 28 : 34)
        : (labelStr.length >= 2 ? 23 : 28);

  ctx.font = serif(fontSize);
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

function base(ctx, accent) {
  ctx.fillStyle = DARK;
  ctx.fillRect(0, 0, SLIDE_W, SLIDE_H);
  ctx.fillStyle = accent;
  ctx.fillRect(64, 70, 62, 6);
}

function footer(ctx, list, year, overlay = false) {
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
  ctx.fillStyle = 'rgba(245,242,236,0.17)';
  ctx.fillRect(64, 1275, 952, 1);
  label(ctx, `${list.toUpperCase()}  •  ${year}`, 64, 1294, '#98949A');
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

  if (list === 'stats') {
    ctx.fillStyle = DARK;
    ctx.fillRect(0, 0, SLIDE_W, SLIDE_H);

    const items = slide.items || [];
    const pieceCount = Math.min(8, items.length);
    if (pieceCount > 0) {
      const seedKey = `stats-cover:${year}:${pieceCount}`;
      const rng = createRng(seedKey);
      const pieces = buildFluidFrescoPieces(pieceCount, rng);
      pieces.forEach((piece) => {
        const item = items[piece.itemIndex];
        const img = imgs[piece.itemIndex];
        if (item?.film) {
          drawFramedOrganicPiece(ctx, piece, img, item.film.titre);
        }
      });
      ctx.fillStyle = 'rgba(10,10,10,0.72)';
      ctx.fillRect(0, 0, SLIDE_W, SLIDE_H);
    }

    const readability = ctx.createLinearGradient(0, 0, SLIDE_W * 0.92, SLIDE_H * 0.85);
    readability.addColorStop(0, 'rgba(10,10,10,0.88)');
    readability.addColorStop(0.6, 'rgba(10,10,10,0.68)');
    readability.addColorStop(1, 'rgba(10,10,10,0.52)');
    ctx.fillStyle = readability;
    ctx.fillRect(0, 0, SLIDE_W, SLIDE_H);

    ctx.fillStyle = accent;
    ctx.fillRect(64, 70, 62, 6);
    label(ctx, 'CARROUSEL STATISTIQUES', 64, 112, PAPER);
    write(ctx, String(year), 62, 220, { font: serif(248), color: accent, maxWidth: 950, lineHeight: 236 });
    write(ctx, slide?.title || 'LES CHIFFRES', 64, 480, { font: serif(156), color: PAPER, maxWidth: 950 });
    label(ctx, slide?.subtitle || 'VUE D’ENSEMBLE DE L’ANNÉE CINÉ', 66, 680, PAPER);
    return;
  }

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

function formatCompactDuration(minutes) {
  const mins = Math.max(0, Number(minutes) || 0);
  const hours = Math.floor(mins / 60);
  if (hours < 72) return `${hours}h`;
  const days = Math.round((mins / (60 * 24)) * 10) / 10;
  return `${String(days).replace('.', ',')}j`;
}

function formatDurationLabel(minutes) {
  const mins = Math.max(0, Math.round(Number(minutes) || 0));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h${String(m).padStart(2, '0')}` : `${m} min`;
}

/**
 * Slide 1 du carrousel stats ("stats_overview" ou "stats") :
 * 6 grands chiffres clés structurés en grille éditoriale 2x3.
 */
function drawStatsOverviewSlide(ctx, slide, stats, year, accent) {
  const s = stats || {};
  const total = s.total ?? s.totalFilms ?? 0;
  const avg = s.average ?? s.avgNote ?? null;
  const avgText = avg == null || Number(avg) <= 0 ? '—' : `${Number(avg).toFixed(1).replace('.', ',')}/5`;
  const totalMins = s.totalMinutes ?? 0;
  const voPct = s.voPct != null ? `${s.voPct}%` : '—';
  const coupsDeCoeur = s.coupsDeCoeurCount ?? s.top ?? 0;
  const sixthMetric =
    s.costPerFilm != null && Number(s.costPerFilm) > 0
      ? { number: `${Number(s.costPerFilm).toFixed(2).replace('.', ',')}€`, label: 'COÛT MOYEN / SÉANCE' }
      : { number: String(s.down ?? 0), label: 'FILMS NOTÉS ≤ 2/5' };

  const metrics =
    Array.isArray(slide?.metrics) && slide.metrics.length > 0
      ? slide.metrics.slice(0, 6)
      : [
          { number: String(total), label: 'FILMS UNIQUES VUS', accented: true },
          { number: avgText, label: 'NOTE MOYENNE', accented: true },
          { number: totalMins > 0 ? formatCompactDuration(totalMins) : '—', label: 'TEMPS EN SALLE', accented: false },
          { number: voPct, label: 'SÉANCES EN VO', accented: false },
          { number: String(coupsDeCoeur), label: 'COUPS DE CŒUR', accented: false },
          { number: sixthMetric.number, label: sixthMetric.label, accented: false },
        ];

  label(ctx, slide?.kicker || 'STATISTIQUES • VUE D’ENSEMBLE', 64, 108, 'rgba(245,242,236,0.62)');
  write(ctx, slide?.title || `${year} en chiffres`, 64, 150, { font: serif(114), color: PAPER, maxWidth: 952, lineHeight: 118 });

  const cols = 2;
  const rows = Math.ceil(metrics.length / cols);
  const gridTop = 315;
  const gridBottom = 1235;
  const gridH = gridBottom - gridTop;
  const rowH = Math.floor(gridH / Math.max(1, rows));
  const colW = Math.floor(952 / cols);

  metrics.forEach((m, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = 64 + col * colW + (col === 1 ? 24 : 0);
    const cellW = colW - 24;
    const y = gridTop + row * rowH;

    if (row > 0 && col === 0) {
      ctx.fillStyle = 'rgba(245,242,236,0.13)';
      ctx.fillRect(64, y - 16, 952, 1);
    }

    const numStr = String(m.number ?? '—');
    const numSize = numStr.length >= 6 ? 64 : 82;
    write(ctx, numStr, x, y + 12, {
      font: syne(numSize),
      color: m.accented ? accent : PAPER,
      maxWidth: cellW,
      lineHeight: numSize + 8,
    });

    write(ctx, String(m.label ?? '').toUpperCase(), x, y + 114, {
      font: sans(22, 700),
      color: 'rgba(245,242,236,0.72)',
      maxWidth: cellW,
      lineHeight: 30,
      maxLines: 2,
    });
  });
}

/**
 * Slide 2 du carrousel stats ("stats_habits") :
 * salle, siège, jour/horaire, durée moyenne, Capucines et économies.
 */
function drawStatsHabitsSlide(ctx, slide, stats, year, accent) {
  const s = stats || {};
  const avgDurText = s.avgDuration > 0 ? formatDurationLabel(s.avgDuration) : '—';
  const topRoomText = s.topRoom || '—';
  const favSeatText = s.favoriteSeat || '—';
  const favDayText = s.favDay && s.favDay !== '--' ? String(s.favDay) : '—';
  const favTimeText = s.favTime && s.favTime !== '--' ? String(s.favTime) : '—';
  const capucinesCount = s.capucinesCount ?? 0;
  const capucinesTotal = s.capucinesTotal ?? 0;
  const capucinesText = capucinesTotal > 0 ? `${capucinesCount}/${capucinesTotal}` : String(capucinesCount);
  const capucinesSub = capucinesTotal > 0 ? `${Math.round((capucinesCount / capucinesTotal) * 100)}% sélection` : 'Sélection Capucines';
  const savingsText = s.savings != null && Number(s.savings) > 0 ? `${Math.round(Number(s.savings))}€` : '—';

  const rows =
    Array.isArray(slide?.habits) && slide.habits.length > 0
      ? slide.habits.slice(0, 6)
      : [
          { tag: 'CAPUCINES', value: capucinesText, sub: capucinesSub },
          { tag: 'DURÉE MOYENNE', value: avgDurText, sub: s.totalMinutes > 0 ? `${Math.round(s.totalMinutes / 60)}h cumulées` : 'Par séance' },
          { tag: 'SALLE PRINCIPALE', value: topRoomText, sub: s.roomSharePct != null ? `${s.roomSharePct}% des séances` : 'Lieu favori' },
          { tag: 'SIÈGE PRÉFÉRÉ', value: favSeatText, sub: s.seatSharePct != null ? `${s.seatSharePct}% du temps` : 'Poste habituel' },
          { tag: 'JOUR & HORAIRE', value: `${favDayText} • ${favTimeText}`, sub: s.voPct != null ? `${s.voPct}% VO` : 'Rythme récurrent' },
          { tag: 'ÉCONOMIES ESTIMÉES', value: savingsText, sub: 'Face au tarif plein' },
        ];

  label(ctx, slide?.kicker || 'STATISTIQUES • HABITUDES & CAPUCINES', 64, 108, 'rgba(245,242,236,0.62)');
  write(ctx, slide?.title || `Tes habitudes en ${year}`, 64, 150, { font: serif(110), color: PAPER, maxWidth: 952, lineHeight: 114 });

  const startY = 305;
  const stepY = 152;

  rows.forEach((r, idx) => {
    const y = startY + idx * stepY;
    if (idx > 0) {
      ctx.fillStyle = 'rgba(245,242,236,0.12)';
      ctx.fillRect(64, y - 14, 952, 1);
    }

    label(ctx, String(r.tag ?? '').toUpperCase(), 64, y, idx === 0 ? accent : 'rgba(245,242,236,0.55)');
    write(ctx, String(r.value ?? '—'), 64, y + 32, {
      font: serif(58),
      color: idx === 0 ? accent : PAPER,
      maxWidth: 630,
      maxLines: 1,
      lineHeight: 62,
    });
    write(ctx, String(r.sub ?? ''), 1016, y + 52, {
      font: sans(22, 600),
      color: 'rgba(245,242,236,0.65)',
      maxWidth: 300,
      maxLines: 1,
      lineHeight: 28,
      align: 'right',
    });
  });
}

/**
 * Slide 3 du carrousel stats ("stats_extremes_capucines") :
 * Les 3 films les plus longs, les 3 films les plus courts et le focus Capucines.
 */
function drawStatsExtremesCapucinesSlide(ctx, slide, stats, year, accent) {
  const s = stats || {};
  const longestFilms = Array.isArray(s.longestFilms) ? s.longestFilms.slice(0, 3) : [];
  const shortestFilms = Array.isArray(s.shortestFilms) ? s.shortestFilms.slice(0, 3) : [];
  const capucinesCount = s.capucinesCount ?? 0;
  const capucinesTotal = s.capucinesTotal ?? 0;

  label(ctx, slide?.kicker || 'STATISTIQUES • DURÉES & CAPUCINES', 64, 108, 'rgba(245,242,236,0.62)');
  write(ctx, slide?.title || `Extrêmes & Capucines ${year}`, 64, 150, { font: serif(104), color: PAPER, maxWidth: 952, lineHeight: 110 });

  // Bloc 1 : Les 3 plus longs
  label(ctx, 'LES 3 PLUS LONGS', 64, 298, accent);
  if (longestFilms.length === 0) {
    write(ctx, 'Aucune durée enregistrée.', 64, 342, { font: sans(25), color: 'rgba(245,242,236,0.6)', maxWidth: 952 });
  } else {
    longestFilms.forEach((f, idx) => {
      const y = 342 + idx * 54;
      write(ctx, `${idx + 1}. ${f.titre || 'Film sans titre'}`, 64, y, {
        font: sans(26, 700),
        color: PAPER,
        maxWidth: 740,
        maxLines: 1,
      });
      write(ctx, formatDurationLabel(f.minutes), 1016, y, {
        font: serif(34),
        color: idx === 0 ? accent : 'rgba(245,242,236,0.8)',
        align: 'right',
        maxWidth: 200,
      });
    });
  }

  // Bloc 2 : Les 3 plus courts
  ctx.fillStyle = 'rgba(245,242,236,0.13)';
  ctx.fillRect(64, 535, 952, 1);
  label(ctx, 'LES 3 PLUS COURTS', 64, 562, accent);
  if (shortestFilms.length === 0) {
    write(ctx, 'Aucune durée enregistrée.', 64, 606, { font: sans(25), color: 'rgba(245,242,236,0.6)', maxWidth: 952 });
  } else {
    shortestFilms.forEach((f, idx) => {
      const y = 606 + idx * 54;
      write(ctx, `${idx + 1}. ${f.titre || 'Film sans titre'}`, 64, y, {
        font: sans(26, 700),
        color: PAPER,
        maxWidth: 740,
        maxLines: 1,
      });
      write(ctx, formatDurationLabel(f.minutes), 1016, y, {
        font: serif(34),
        color: idx === 0 ? accent : 'rgba(245,242,236,0.8)',
        align: 'right',
        maxWidth: 200,
      });
    });
  }

  // Bloc 3 : Focus Capucines
  ctx.fillStyle = 'rgba(245,242,236,0.13)';
  ctx.fillRect(64, 800, 952, 1);
  label(ctx, 'SÉLECTION CAPUCINES', 64, 832, accent);

  const capMainText = capucinesTotal > 0 ? `${capucinesCount} / ${capucinesTotal}` : `${capucinesCount} film${capucinesCount > 1 ? 's' : ''}`;
  write(ctx, capMainText, 64, 878, {
    font: syne(82),
    color: PAPER,
    maxWidth: 952,
    lineHeight: 90,
  });

  const capDetail =
    capucinesTotal > 0
      ? `${Math.min(100, Math.round((capucinesCount / capucinesTotal) * 100))}% de la sélection Capucines de la période`
      : 'Films marqués Capucines dans ton carnet';
  write(ctx, capDetail, 64, 982, {
    font: sans(26, 600),
    color: 'rgba(245,242,236,0.72)',
    maxWidth: 952,
    lineHeight: 36,
  });
}

/**
 * Slide 4 du carrousel stats ("stats_genres_notes") :
 * visualisations graphiques des genres dominants et de la distribution des notes (1 à 5).
 */
function drawStatsGenresNotesSlide(ctx, slide, stats, year, accent) {
  const s = stats || {};
  const genres = Array.isArray(s.topGenres) && s.topGenres.length > 0 ? s.topGenres.slice(0, 5) : [];
  const dist = Array.isArray(s.ratingDistribution) && s.ratingDistribution.length > 0
    ? s.ratingDistribution
    : [1, 2, 3, 4, 5].map((rating) => ({ rating, count: 0 }));

  label(ctx, slide?.kicker || 'STATISTIQUES • GENRES & NOTES', 64, 108, 'rgba(245,242,236,0.62)');
  write(ctx, slide?.title || `Goûts & notes ${year}`, 64, 150, { font: serif(110), color: PAPER, maxWidth: 952, lineHeight: 114 });

  label(ctx, 'GENRES LES PLUS VUS', 64, 305, accent);
  if (genres.length === 0) {
    write(ctx, 'Données de genres non renseignées sur cette période.', 64, 355, {
      font: sans(28),
      color: 'rgba(245,242,236,0.65)',
      maxWidth: 952,
    });
  } else {
    const maxGenreCount = Math.max(...genres.map((g) => Number(g.count) || 0), 1);
    genres.forEach((g, i) => {
      const y = 358 + i * 78;
      write(ctx, String(g.name), 64, y, { font: sans(26, 700), color: PAPER, maxWidth: 340, maxLines: 1 });
      write(ctx, `${g.count}`, 1016, y, { font: syne(26), color: 'rgba(245,242,236,0.78)', align: 'right', maxWidth: 120 });

      const barX = 415;
      const barW = 540;
      const barY = y + 6;
      const barH = 18;
      ctx.fillStyle = 'rgba(245,242,236,0.12)';
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 9);
      ctx.fill();

      const fillW = Math.max(12, Math.round(((Number(g.count) || 0) / maxGenreCount) * barW));
      ctx.fillStyle = i === 0 ? accent : 'rgba(245,242,236,0.75)';
      ctx.beginPath();
      ctx.roundRect(barX, barY, fillW, barH, 9);
      ctx.fill();
    });
  }

  ctx.fillStyle = 'rgba(245,242,236,0.14)';
  ctx.fillRect(64, 775, 952, 1);
  label(ctx, 'DISTRIBUTION DES NOTES', 64, 805, accent);

  const maxRatingCount = Math.max(...dist.map((d) => Number(d.count) || 0), 1);
  const chartTop = 875;
  const chartBottom = 1175;
  const chartMaxBarH = 210;
  const slotW = Math.floor(952 / dist.length);

  dist.forEach((d, idx) => {
    const count = Number(d.count) || 0;
    const cx = 64 + idx * slotW + Math.floor(slotW / 2);
    const barW = 76;
    const barH = count > 0 ? Math.max(14, Math.round((count / maxRatingCount) * chartMaxBarH)) : 6;
    const barY = chartBottom - barH;

    write(ctx, String(count), cx, barY - 34, {
      font: sans(22, 700),
      color: 'rgba(245,242,236,0.75)',
      align: 'center',
      maxWidth: slotW,
    });

    ctx.fillStyle = d.rating >= 4 ? accent : 'rgba(245,242,236,0.45)';
    ctx.beginPath();
    ctx.roundRect(cx - barW / 2, barY, barW, barH, 10);
    ctx.fill();

    write(ctx, `${d.rating}/5`, cx, chartBottom + 14, {
      font: serif(36),
      color: PAPER,
      align: 'center',
      maxWidth: slotW,
    });
  });
}

/**
 * Répartit les films sur 3 lignes max (2 sur la 1re ligne centrée, puis 4 + 4 sur les
 * lignes suivantes pour 10 films), avec espacement homogène, hauteur normalisée
 * par ligne et bulles de classement en police Serif.
 */
function drawRecapSlide(ctx, slide, imgs, meta) {
  const { list, year, count } = meta;
  const items = slide.items || [];
  const totalItems = items.length;
  const headerText = `${list === 'top' ? 'TOP' : 'DOWN'} ${count}  •  ${year}`;

  write(ctx, headerText, 24, 62, { font: serif(84), color: PAPER, maxWidth: SLIDE_W - 48, lineHeight: 88 });

  if (totalItems === 0) return;

  const rowGroups = [];
  if (totalItems <= 2) {
    rowGroups.push(items.map((_, idx) => idx));
  } else if (totalItems <= 6) {
    rowGroups.push([0, 1]);
    rowGroups.push(Array.from({ length: totalItems - 2 }, (_, k) => 2 + k));
  } else {
    rowGroups.push([0, 1]);
    const rest = totalItems - 2;
    const secondCount = Math.ceil(rest / 2);
    rowGroups.push(Array.from({ length: secondCount }, (_, k) => 2 + k));
    rowGroups.push(Array.from({ length: rest - secondCount }, (_, k) => 2 + secondCount + k));
  }

  const areaTop = 160;
  const areaBottom = 1266;
  const areaH = areaBottom - areaTop;
  const rowGap = 8;
  const colGap = 6;
  const rowCount = rowGroups.length;
  const normalizedRowH = Math.floor((areaH - (rowCount - 1) * rowGap) / rowCount);

  let cursorY = areaTop;
  rowGroups.forEach((indices, rowIdx) => {
    const cols = indices.length;
    const cellW = Math.floor((SLIDE_W - (cols - 1) * colGap) / cols);
    const totalRowW = cols * cellW + (cols - 1) * colGap;
    const startX = Math.round((SLIDE_W - totalRowW) / 2);
    const tier = cols === 2 ? 'large' : cols === 3 ? 'medium' : 'small';

    indices.forEach((itemIdx, colIdx) => {
      const item = items[itemIdx];
      const x = startX + colIdx * (cellW + colGap);
      const { drawX, drawY, drawW, drawH } = normalizedPoster(
        ctx,
        imgs[itemIdx],
        item.film.titre,
        x,
        cursorY,
        cellW,
        normalizedRowH,
        cols === 2 ? 10 : 7
      );
      drawRankBubble(ctx, item.rank, drawX, drawY, drawW, drawH, tier);
    });

    cursorY += normalizedRowH + (rowIdx < rowCount - 1 ? rowGap : 0);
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

function parseMinutesFromDuration(duree) {
  if (!duree) return null;
  const str = String(duree).toLowerCase().replace(/\s/g, '');
  if (str.includes('h')) {
    const parts = str.split('h');
    const total = (parseInt(parts[0], 10) || 0) * 60 + (parseInt(parts[1], 10) || 0);
    return total > 0 ? total : null;
  }
  const num = parseInt(str, 10);
  return Number.isFinite(num) && num > 0 ? num : null;
}

/**
 * Construit automatiquement les données statistiques complètes et les slides du
 * 3e carrousel ("stats") pour une année donnée à partir de l'historique.
 */
export function buildStatsCarouselData(year, historyData = [], options = {}) {
  const targetYear = String(year || new Date().getFullYear());
  const yearFilms = (Array.isArray(historyData) ? historyData : []).filter((f) =>
    String(f?.date || '').endsWith(targetYear)
  );

  const notes = yearFilms
    .map((f) => parseFloat(String(f.note || '').replace(',', '.')))
    .filter((n) => Number.isFinite(n) && n > 0);
  const average = notes.length ? notes.reduce((a, b) => a + b, 0) / notes.length : null;

  const timedFilms = yearFilms
    .map((f) => ({ titre: f.titre, minutes: parseMinutesFromDuration(f.duree) }))
    .filter((f) => f.minutes != null);

  const totalMinutes = timedFilms.reduce((acc, f) => acc + f.minutes, 0);
  const avgDuration = timedFilms.length ? Math.round(totalMinutes / timedFilms.length) : 0;

  const sortedByDuration = [...timedFilms].sort((a, b) => b.minutes - a.minutes);
  const longestFilms = sortedByDuration.slice(0, 3);
  const shortestFilms = [...timedFilms].sort((a, b) => a.minutes - b.minutes).slice(0, 3);

  let vfCount = 0;
  let voCount = 0;
  const roomCounts = {};
  const seatCounts = {};
  const genreCounts = {};
  const dayCounts = [0, 0, 0, 0, 0, 0, 0];
  const timeCounts = { Matin: 0, 'Après-midi': 0, Soirée: 0, Nuit: 0 };

  yearFilms.forEach((f) => {
    const lang = String(f.langue || 'VF').toUpperCase().trim();
    if (lang === 'VF' || lang === 'FRA' || lang === 'VFQ') vfCount += 1;
    else voCount += 1;

    const salle = String(f.salle || '').trim();
    if (salle && salle !== '?' && !salle.toUpperCase().includes('NON RENSEIGN')) {
      roomCounts[salle] = (roomCounts[salle] || 0) + 1;
    }

    const siege = String(f.siege || '').trim().toUpperCase();
    if (siege && siege !== '?' && !siege.includes('NON RENSEIGN')) {
      seatCounts[siege] = (seatCounts[siege] || 0) + 1;
    }

    if (f.genre) {
      String(f.genre)
        .split(',')
        .map((g) => g.trim())
        .filter(Boolean)
        .forEach((g) => {
          genreCounts[g] = (genreCounts[g] || 0) + 1;
        });
    }

    if (f.date) {
      const [d, m, y] = String(f.date).split('/');
      const dt = new Date(Number(y), Number(m) - 1, Number(d));
      if (!Number.isNaN(dt.getTime())) dayCounts[dt.getDay()] += 1;
    }

    if (f.heure) {
      const h = parseInt(String(f.heure).split(':')[0], 10);
      if (!Number.isNaN(h)) {
        if (h < 12) timeCounts.Matin += 1;
        else if (h < 18) timeCounts['Après-midi'] += 1;
        else if (h < 22) timeCounts.Soirée += 1;
        else timeCounts.Nuit += 1;
      }
    }
  });

  const totalLang = vfCount + voCount;
  const voPct = totalLang > 0 ? Math.round((voCount / totalLang) * 100) : 0;

  const topRoomEntry = Object.entries(roomCounts).sort((a, b) => b[1] - a[1])[0] || null;
  const favSeatEntry = Object.entries(seatCounts).sort((a, b) => b[1] - a[1])[0] || null;

  const dayNames = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const maxDayVal = Math.max(...dayCounts);
  const favDay = maxDayVal > 0 ? dayNames[dayCounts.indexOf(maxDayVal)] : '--';
  const maxTimeVal = Math.max(...Object.values(timeCounts));
  const favTime = maxTimeVal > 0
    ? Object.keys(timeCounts).reduce((a, b) => (timeCounts[a] > timeCounts[b] ? a : b))
    : '--';

  const topGenres = Object.entries(genreCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const ratingDistribution = [1, 2, 3, 4, 5].map((rating) => ({
    rating,
    count: notes.filter((n) => Math.round(n * 2) / 2 >= rating - 0.25 && Math.round(n * 2) / 2 < rating + 0.25).length,
  }));

  const coupsDeCoeurCount = yearFilms.filter((f) => {
    const ok = f.coupDeCoeur === true || f.coupDeCoeur === 'OUI' || f.coupDeCoeur === 1;
    const n = parseFloat(String(f.note || '0').replace(',', '.'));
    return ok || n >= 4.5;
  }).length;

  const capucinesCount = yearFilms.filter((f) => f.capucine === true || f.capucine === 1 || String(f.capucine) === '1').length;
  const capucinesTotal = Number(options.capucinesTotal) || 0;

  const totalFilms = yearFilms.length;
  const top = notes.filter((n) => n >= 4).length;
  const down = notes.filter((n) => n <= 2).length;

  const stats = {
    total: totalFilms,
    totalFilms,
    average,
    rated: notes.length,
    top,
    down,
    totalMinutes,
    avgDuration,
    voPct,
    coupsDeCoeurCount,
    capucinesCount,
    capucinesTotal,
    longestFilms,
    shortestFilms,
    topRoom: topRoomEntry ? topRoomEntry[0] : '—',
    roomSharePct: topRoomEntry && totalFilms > 0 ? Math.round((topRoomEntry[1] / totalFilms) * 100) : null,
    favoriteSeat: favSeatEntry ? favSeatEntry[0] : '—',
    seatSharePct: favSeatEntry && totalFilms > 0 ? Math.round((favSeatEntry[1] / totalFilms) * 100) : null,
    favDay,
    favTime,
    topGenres,
    ratingDistribution,
    costPerFilm: options.costPerFilm ?? null,
    savings: options.savings ?? null,
  };

  const coverItems = yearFilms
    .filter((f) => f.affiche || f.titre)
    .slice(0, 8)
    .map((film, idx) => ({ rank: idx + 1, film }));

  const slides = [
    { type: 'cover', items: coverItems },
    { type: 'stats_overview' },
    { type: 'stats_habits' },
    { type: 'stats_extremes_capucines' },
    { type: 'stats_genres_notes' },
    { type: 'cta' },
  ];

  return { slides, stats };
}

async function draw(slide, meta) {
  const { list, year, stats, cta } = meta;
  const isFilmCarousel = list === 'top' || list === 'down';

  // Aucune slide de stats ne doit apparaître dans les carrousels Top / Down
  if (isFilmCarousel && slide.type === 'stats') return null;

  const accent = COLORS[list] || COLORS.top;
  const canvas = document.createElement('canvas');
  canvas.width = SLIDE_W;
  canvas.height = SLIDE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas indisponible');

  const isFullBleed = isFilmCarousel && (slide.type === 'solo' || slide.type === 'pair' || slide.type === 'cover');

  if (!isFullBleed) base(ctx, accent);

  const imgs = await Promise.all((slide.items || []).map((item) => loadPoster(item.film?.affiche)));

  if (slide.type === 'cover') {
    drawCoverSlide(ctx, slide, imgs, meta);
  } else if (list === 'stats' && slide.type === 'stats_habits') {
    drawStatsHabitsSlide(ctx, slide, stats, year, accent);
  } else if (list === 'stats' && slide.type === 'stats_extremes_capucines') {
    drawStatsExtremesCapucinesSlide(ctx, slide, stats, year, accent);
  } else if (list === 'stats' && slide.type === 'stats_genres_notes') {
    drawStatsGenresNotesSlide(ctx, slide, stats, year, accent);
  } else if (list === 'stats' && (slide.type === 'stats' || slide.type === 'stats_overview')) {
    drawStatsOverviewSlide(ctx, slide, stats, year, accent);
  } else if (isFilmCarousel && slide.type === 'pair') {
    const colW = SLIDE_W / 2;
    slide.items.slice(0, 2).forEach((item, i) => drawPairColumn(ctx, item, imgs[i], i * colW, accent));
    ctx.fillStyle = 'rgba(245,242,236,0.22)';
    ctx.fillRect(colW - 1, 0, 2, SLIDE_H);
  } else if (isFilmCarousel && slide.type === 'solo') {
    drawSoloSlide(ctx, slide, imgs[0], accent);
  } else if (slide.type === 'note') {
    const item = slide.items[0];
    write(ctx, `#${item.rank} • ${item.film.titre}`, 65, 145, { font: serif(85), color: accent, maxWidth: 930, maxLines: 3, lineHeight: 90 });
    write(ctx, item.comment, 65, 520, { font: sans(52), color: PAPER, maxWidth: 940, maxLines: 10, lineHeight: 72 });
  } else if (isFilmCarousel && slide.type === 'recap') {
    drawRecapSlide(ctx, slide, imgs, meta);
  } else if (slide.type === 'cta') {
    label(ctx, 'ET TOI ?', 65, 165, accent);
    write(
      ctx,
      cta ||
        (list === 'stats'
          ? 'Et toi, quel a été ton rythme en salle cette année ?'
          : list === 'top'
            ? 'Et toi, quel film a marqué ton année ?'
            : 'Et toi, ta plus grande déception ?'),
      65,
      430,
      { font: serif(116), color: PAPER, maxWidth: 940, maxLines: 5, lineHeight: 122 }
    );
  }

  footer(ctx, list, year, isFullBleed);
  return canvas;
}

export async function renderSlides(slides, meta) {
  await Promise.all(
    [serif(40), sans(40), sans(40, 700), syne(40)].map((font) =>
      document.fonts.load(font).catch(() => null)
    )
  );
  const files = [];
  let outputIndex = 0;
  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    const withIndex = slide.type === 'pair' ? { ...slide, pairIndex: slides.slice(0, i).filter((s) => s.type === 'pair').length } : slide;
    const canvas = await draw(withIndex, meta);
    if (!canvas) continue;
    outputIndex += 1;
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error(`Échec rendu slide ${outputIndex}`);
    files.push(new File([blob], `${meta.list.toUpperCase()}_${meta.year}_${String(outputIndex).padStart(2, '0')}.png`, { type: 'image/png' }));
  }
  return files;
}