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
  const img = new Image(); img.crossOrigin = 'anonymous';
  img.onload = () => resolve(img); img.onerror = () => resolve(null); img.src = getPosterUrl(path);
});
function write(ctx, input, x, y, options = {}) {
  const { font = sans(36), color = PAPER, maxWidth = 920, lineHeight = 48, maxLines = 3, align = 'left' } = options;
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'top';
  const words = String(input ?? '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines = []; let row = '';
  for (const word of words) {
    const candidate = row ? `${row} ${word}` : word;
    if (row && ctx.measureText(candidate).width > maxWidth) { lines.push(row); row = word; } else row = candidate;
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
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.clip();
  ctx.fillStyle = '#252428'; ctx.fillRect(x, y, w, h);
  if (img) {
    const factor = Math.max(w / img.width, h / img.height);
    ctx.drawImage(img, x + (w - img.width * factor) / 2, y + (h - img.height * factor) / 2, img.width * factor, img.height * factor);
  } else write(ctx, title, x + 20, y + h / 2 - 35, { font: sans(30, 700), maxWidth: w - 40, maxLines: 3, lineHeight: 36 });
  ctx.restore();
}
const ratingLabel = (value) => value == null ? 'Sans note' : `${String(value).replace('.', ',')}/5`;
function label(ctx, text, x, y, color) { write(ctx, text, x, y, { font: sans(25, 700), color, maxWidth: 900, lineHeight: 35 }); }
function base(ctx, paper, accent) {
  ctx.fillStyle = paper ? PAPER : DARK; ctx.fillRect(0, 0, SLIDE_W, SLIDE_H);
  ctx.fillStyle = accent; ctx.fillRect(64, 70, 62, 6);
}
function footer(ctx, list, year, paper) {
  const textColor = paper ? '#66615B' : '#98949A';
  ctx.fillStyle = paper ? 'rgba(24,23,23,0.13)' : 'rgba(245,242,236,0.17)'; ctx.fillRect(64, 1275, 952, 1);
  label(ctx, `${list.toUpperCase()}  •  ${year}`, 64, 1294, textColor);
}
function itemPanel(ctx, item, img, x, y, accent, paper) {
  const ink = paper ? INK : PAPER; const muted = paper ? '#514D49' : '#B9B7C0';
  image(ctx, img, item.film.titre, x, y, 235, 340);
  write(ctx, `#${item.rank}`, x + 265, y, { font: serif(106), color: accent, maxWidth: 620 });
  const next = write(ctx, item.film.titre, x + 265, y + 135, { font: sans(44, 700), color: ink, maxWidth: 615, maxLines: 3, lineHeight: 49 });
  write(ctx, ratingLabel(item.film.rating), x + 265, Math.max(next + 5, y + 285), { font: sans(31, 700), color: accent, maxWidth: 610 });
  if (item.comment) write(ctx, item.comment, x, y + 350, { font: sans(23), color: muted, maxWidth: 930, maxLines: 6, lineHeight: 28 });
}
async function draw(slide, meta) {
  const { list, year, stats, count, cta } = meta;
  const accent = COLORS[list] || COLORS.top;
  const canvas = document.createElement('canvas'); canvas.width = SLIDE_W; canvas.height = SLIDE_H;
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Canvas indisponible');
  const paper = slide.type === 'stats' || slide.type === 'recap' || (slide.type === 'pair' && (slide.pairIndex || 0) % 2 === 1);
  base(ctx, paper, accent);
  const imgs = await Promise.all((slide.items || []).map((item) => loadPoster(item.film.affiche)));
  const title = `${list === 'top' ? 'TOP' : 'DOWN'} ${count}`;
  if (slide.type === 'cover') {
    label(ctx, 'MON ANNÉE CINÉ', 64, 112, PAPER);
    write(ctx, String(year), 62, 226, { font: serif(248), color: accent, maxWidth: 950, lineHeight: 240 });
    write(ctx, title, 64, 490, { font: serif(164), color: PAPER, maxWidth: 950 });
    label(ctx, list === 'top' ? 'MES FILMS PRÉFÉRÉS' : 'MES PLUS GRANDES DÉCEPTIONS', 66, 690, PAPER);
    const coverItems = slide.items.slice(0, 3);
    const positions = [[65, 775], [360, 765], [655, 785]];
    coverItems.forEach((item, i) => image(ctx, imgs[i], item.film.titre, positions[i][0], positions[i][1], 265, 405));
  } else if (slide.type === 'stats') {
    write(ctx, `${year} en chiffres`, 64, 140, { font: serif(110), color: INK, maxWidth: 945 });
    const blocks = [
      { number: String(stats.total), text: 'FILMS UNIQUES VUS' },
      { number: stats.average == null ? '—' : `${stats.average.toFixed(1).replace('.', ',')}/5`, text: `NOTE MOYENNE • ${stats.rated} FILMS NOTÉS` },
      { number: String(list === 'top' ? stats.top : stats.down), text: list === 'top' ? 'FILMS NOTÉS ≥ 4/5' : 'FILMS NOTÉS ≤ 2/5' },
    ];
    blocks.forEach((block, i) => { const y = 330 + i * 295; write(ctx, block.number, 68, y, { font: syne(112), color: INK, maxWidth: 925 }); label(ctx, block.text, 72, y + 128, '#544F4C'); });
  } else if (slide.type === 'pair') {
    label(ctx, title, 68, 112, paper ? INK : PAPER);
    slide.items.forEach((item, i) => itemPanel(ctx, item, imgs[i], 68, 140 + i * 560, accent, paper));
  } else if (slide.type === 'solo') {
    const item = slide.items[0];
    write(ctx, `#${item.rank}`, 64, 110, { font: serif(200), color: accent, maxWidth: 900 });
    const x = slide.feature ? 250 : 275, w = slide.feature ? 580 : 530;
    image(ctx, imgs[0], item.film.titre, x, 317, w, 735, 18);
    const titleEnd = write(ctx, item.film.titre, 540, 1080, { font: serif(68), color: PAPER, align: 'center', maxWidth: 950, maxLines: 2, lineHeight: 69 });
    write(ctx, ratingLabel(item.film.rating), 540, titleEnd + 7, { font: sans(31, 700), color: accent, align: 'center', maxWidth: 900 });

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
    write(ctx, cta || (list === 'top' ? 'Et toi, quel film a marqué ton année ?' : 'Et toi, ta plus grande déception ?'), 65, 430,
      { font: serif(116), color: PAPER, maxWidth: 940, maxLines: 5, lineHeight: 122 });
  }
  footer(ctx, list, year, paper);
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
