/* Dessin de la story : un billet (affiche + talon) sur un fond tiré de l'affiche. */
export const W = 1080;
export const H = 1920;

const TW = 1026;           // billet : 95 % de la largeur
const TH = 1672;
const TOP = 34;            // laisse 10 % libres en bas (réponse Instagram)
const POSTER_H = 1315;
const RADIUS = 48;
const TILT = (-1.2 * Math.PI) / 180;
const INK = '#1b1917';
const PAPER = [245, 241, 232];
const FALLBACK = [74, 58, 48];

export const serif = (s) => `italic ${s}px galinoy, serif`;
export const sans = (s, weight = 600) => `${weight} ${s}px Outfit, sans-serif`;
export const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v * t + b[i] * (1 - t))).join(',')})`;

/* Couleur moyenne de l'affiche, pondérée par la saturation. */
export function accentOf(img) {
  if (!img) return FALLBACK;
  try {
    const c = Object.assign(document.createElement('canvas'), { width: 40, height: 60 });
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, 40, 60);
    const { data } = ctx.getImageData(0, 0, 40, 60);
    const sum = [0, 0, 0];
    let total = 0;
    for (let i = 0; i < data.length; i += 4) {
      const px = [data[i], data[i + 1], data[i + 2]];
      const weight = ((Math.max(...px) - Math.min(...px)) / 255) ** 2 + 0.02;
      px.forEach((v, n) => { sum[n] += v * weight; });
      total += weight;
    }
    return sum.map((v) => v / total);
  } catch {
    return FALLBACK;
  }
}

export function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function fit(ctx, text, font, size, min, max) {
  let s = size;
  ctx.font = font(s);
  while (s > min && ctx.measureText(text).width > max) {
    s -= 2;
    ctx.font = font(s);
  }
}

function drawStub(ctx, { title, tags, phrase, meta }) {
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cx = TW / 2;
  const max = TW - 80;

  const blocks = [{
    h: 80,
    draw: (y) => {
      const text = title || 'Titre du film';
      fit(ctx, text, serif, 80, 44, max);
      ctx.fillText(text, cx, y + 40, max);
    },
  }];

  if (tags.length) {
    blocks.push({
      h: 44,
      draw: (y) => {
        let size = 27;
        let widths;
        let total;
        do {
          ctx.font = sans(size);
          widths = tags.map((t) => ctx.measureText(t).width + 40);
          total = widths.reduce((a, b) => a + b, 12 * (tags.length - 1));
          size -= 1;
        } while (total > max && size > 18);
        let x = cx - total / 2;
        tags.forEach((tag, i) => {
          roundedRect(ctx, x, y, widths[i], 44, 22);
          ctx.stroke();
          ctx.fillText(tag, x + widths[i] / 2, y + 23);
          x += widths[i] + 12;
        });
      },
    });
  }

  if (phrase) {
    blocks.push({
      h: 46,
      draw: (y) => {
        const text = `«\u00A0${phrase}\u00A0»`;
        fit(ctx, text, (s) => sans(s, 400), 36, 24, max);
        ctx.fillText(text, cx, y + 23, max);
      },
    });
  }

  // Bloc centré entre les crénelures et le filet des métadonnées.
  const height = blocks.reduce((a, b) => a + b.h, 14 * (blocks.length - 1));
  let y = POSTER_H + 20 + (214 - height) / 2;
  blocks.forEach((block) => { block.draw(y); y += block.h + 14; });

  const ruleY = POSTER_H + 240;
  ctx.fillRect(40, ruleY, max, 2);
  const cell = max / (meta.length || 1);
  meta.forEach(([label, value], i) => {
    const x = 40 + cell * (i + 0.5);
    ctx.globalAlpha = 0.7;
    ctx.font = sans(23, 400);
    ctx.fillText(label, x, ruleY + 32);
    ctx.globalAlpha = 1;
    ctx.font = sans(34);
    ctx.fillText(value, x, ruleY + 72, cell - 10);
  });
}

/* Jonction affiche / talon : deux demi-cercles et le crénelage rectangulaire. */
export function junctionPath() {
  const path = new Path2D();
  [0, TW].forEach((x) => {
    path.moveTo(x + 35, POSTER_H);
    path.arc(x, POSTER_H, 35, 0, Math.PI * 2);
  });
  junctionTeeth().forEach((tooth) => path.rect(...tooth));
  return path;
}

/* [x, y, largeur, hauteur] de chaque créneau rectangulaire. */
export function junctionTeeth() {
  const step = TW * 0.052;
  const teeth = [];
  for (let x = 35 + step / 2; x < TW - 35 - step / 2; x += step) {
    teeth.push([x, POSTER_H - 12, step * 0.57, 24]);
  }
  return teeth;
}

export function drawTicket(img, accent, content) {
  const canvas = Object.assign(document.createElement('canvas'), { width: TW, height: TH });
  const ctx = canvas.getContext('2d');
  roundedRect(ctx, 0, 0, TW, TH, RADIUS);
  ctx.clip();
  ctx.fillStyle = mix(accent, PAPER, 0.14);
  ctx.fillRect(0, 0, TW, TH);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, TW, POSTER_H);
  ctx.clip();
  if (img) {
    const k = Math.max(TW / img.width, POSTER_H / img.height);
    ctx.drawImage(img, (TW - img.width * k) / 2, (POSTER_H - img.height * k) / 2, img.width * k, img.height * k);
  } else {
    ctx.fillStyle = mix(accent, [0, 0, 0], 0.8);
    ctx.fillRect(0, 0, TW, POSTER_H);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = serif(72);
    ctx.fillText('Affiche du film', TW / 2, POSTER_H / 2);
  }
  ctx.restore();

  drawStub(ctx, content);

  ctx.globalCompositeOperation = 'destination-out';
  ctx.fill(junctionPath());
  return canvas;
}

export async function renderBillet({ posterImg, ...content }) {
  await Promise.all([
    document.fonts.load(serif(80)),
    document.fonts.load(sans(30, 400)),
    document.fonts.load(sans(30)),
  ]).catch(() => {});

  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = canvas.getContext('2d');
  const accent = accentOf(posterImg);
  const background = ctx.createLinearGradient(0, 0, W * 0.4, H);
  background.addColorStop(0, mix(accent, [0, 0, 0], 0.6));
  background.addColorStop(1, mix(accent, [0, 0, 0], 0.12));
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, W, H);

  ctx.translate(W / 2, TOP + TH / 2);
  ctx.rotate(TILT);
  ctx.shadowColor = 'rgba(0,0,0,.5)';
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 40;
  ctx.drawImage(drawTicket(posterImg, accent, content), -TW / 2, -TH / 2);
  return canvas;
}

export const loadImage = (src) => new Promise((resolve) => {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = src;
});

/* Passe par un blob pour ne pas « tainter » le canvas ; proxy en secours. */
export async function loadPoster(url) {
  if (/^(data:|blob:)/.test(url)) return loadImage(url);
  const proxy = import.meta.env.DEV ? '/tmdb-proxy' : '/api/proxy-image';
  for (const src of [url, `${proxy}?url=${encodeURIComponent(url)}`]) {
    try {
      const response = await fetch(src, { mode: 'cors', cache: 'force-cache' });
      if (!response.ok) continue;
      const local = URL.createObjectURL(await response.blob());
      const img = await loadImage(local);
      URL.revokeObjectURL(local);
      if (img) return img;
    } catch { /* source suivante */ }
  }
  return null;
}