import { getPosterUrl } from './rankingData';

export const SLIDE_W = 1080;
export const SLIDE_H = 1440;
const ACCENT = { top: '#E8B200', down: '#D64032' };
const serif = (size) => `italic 400 ${size}px "Instrument Serif", serif`;
const sans = (size, weight = 500) => `${weight} ${size}px "DM Sans", sans-serif`;

const loadImage = (url) => new Promise((resolve) => {
  if (!url) return resolve(null);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = getPosterUrl(url);
});

// Draws wrapped text and returns the y position after the last line.
function text(ctx, value, x, y, { font, color = '#F0EEF5', width = 960, lines = 2, lineHeight = 48, align = 'center' }) {
  Object.assign(ctx, { font, fillStyle: color, textAlign: align });
  const rows = [''];
  String(value || '').split(/\s+/).filter(Boolean).forEach((word) => {
    const last = rows[rows.length - 1];
    const next = last ? `${last} ${word}` : word;
    if (ctx.measureText(next).width <= width || !last) rows[rows.length - 1] = next;
    else rows.push(word);
  });
  const shown = rows.slice(0, lines);
  if (rows.length > lines) shown[lines - 1] += '…';
  shown.forEach((row, i) => {
    let out = row;
    while (ctx.measureText(out).width > width && out.length > 2) out = `${out.slice(0, -2)}…`;
    ctx.fillText(out, x, y + i * lineHeight);
  });
  return y + shown.length * lineHeight;
}

function poster(ctx, img, title, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, 18);
  else ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = '#1C1C20';
  ctx.fillRect(x, y, w, h);
  if (img) {
    const scale = Math.max(w / img.width, h / img.height);
    ctx.drawImage(img, x + (w - img.width * scale) / 2, y + (h - img.height * scale) / 2, img.width * scale, img.height * scale);
  } else {
    text(ctx, title, x + w / 2, y + h / 2, { font: sans(24), width: w - 20, lines: 3, lineHeight: 30 });
  }
  ctx.restore();
}

async function drawSlide(slide, { list, year, count, cta }) {
  const canvas = document.createElement('canvas');
  canvas.width = SLIDE_W;
  canvas.height = SLIDE_H;
  const ctx = canvas.getContext('2d');
  const color = ACCENT[list];
  const name = `${list === 'top' ? 'TOP' : 'DOWN'} ${count}`;
  ctx.fillStyle = '#0A0A0A';
  ctx.fillRect(0, 0, SLIDE_W, SLIDE_H);
  const images = await Promise.all((slide.items || []).map((item) => loadImage(item.film.affiche)));

  if (slide.type === 'cover') {
    text(ctx, name, 540, 700, { font: serif(220), color });
    text(ctx, `Mes films de ${year}`, 540, 830, { font: sans(52, 600) });
  } else if (slide.type === 'pair') {
    slide.items.forEach((item, i) => {
      const y = slide.items.length === 1 ? 405 : 60 + i * 690;
      poster(ctx, images[i], item.film.titre, 60, y, 420, 630);
      text(ctx, `#${item.rank}`, 530, y + 160, { font: serif(150), color, align: 'left', width: 500 });
      const next = text(ctx, item.film.titre, 530, y + 260, { font: sans(46, 700), align: 'left', width: 490, lines: 3, lineHeight: 54 });
      text(ctx, item.comment, 530, next + 30, { font: sans(32), color: '#B9B7C0', align: 'left', width: 490, lines: 4, lineHeight: 42 });
    });
  } else if (slide.type === 'solo') {
    const [item] = slide.items;
    text(ctx, `#${item.rank}`, 540, 135, { font: serif(130), color });
    poster(ctx, images[0], item.film.titre, 240, 170, 600, 900);
    text(ctx, item.film.titre, 540, 1145, { font: sans(48, 700), lines: 2, lineHeight: 56 });
    text(ctx, item.comment, 540, 1280, { font: sans(32), color: '#B9B7C0', lines: 4, lineHeight: 42 });
  } else if (slide.type === 'recap') {
    text(ctx, `${name} de ${year}`, 540, 180, { font: serif(100), color });
    slide.items.forEach((item, i) => {
      const x = 30 + (i % 5) * 210;
      const y = 320 + Math.floor(i / 5) * 470;
      poster(ctx, images[i], item.film.titre, x, y, 180, 270);
      text(ctx, `#${item.rank}`, x + 90, y + 320, { font: serif(50), color, width: 180 });
      text(ctx, item.film.titre, x + 90, y + 355, { font: sans(22, 600), width: 180, lines: 2, lineHeight: 28 });
    });
  } else {
    text(ctx, cta, 540, 690, { font: serif(100), color, width: 900, lines: 4, lineHeight: 115 });
  }
  return canvas;
}

export async function renderSlides(slides, meta) {
  await Promise.all([serif(40), sans(40), sans(40, 600), sans(40, 700)].map((f) => document.fonts.load(f).catch(() => {})));
  const files = [];
  for (const [i, slide] of slides.entries()) {
    const canvas = await drawSlide(slide, meta);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Image non générée');
    files.push(new File([blob], `${meta.list.toUpperCase()}_${meta.year}_${String(i + 1).padStart(2, '0')}.png`, { type: 'image/png' }));
  }
  return files;
}