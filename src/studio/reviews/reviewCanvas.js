/* Carrousel « planche contact » : 3 pages en 4:5. */
import { accentOf, drawTicket, fit, sans, serif } from '../seance/storyBillet';

export const W = 1080;
export const H = 1350;
const INK = '#1b1917';
const LIGHT = '#f1efeb';
const PAPER = '#eeefe6';
const RED = '#d24a32';
const STRIP_TOP = 74;      // juste sous les crénelages du haut (20..53)
const STRIP_H = H - 148;   // 1202px : s'arrête juste avant ceux du bas (1297..1330)
const hand = (s) => `600 ${s}px Caveat, cursive`;

function sheet() {
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#121211';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#77736b';
  for (let x = 27; x < W; x += 90) {
    ctx.fillRect(x, 20, 33, 33);
    ctx.fillRect(x, H - 53, 33, 33);
  }
  return [canvas, ctx];
}

function tilted(ctx, x, y, w, h, deg, draw) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.translate(-w / 2, -h / 2);
  draw();
  ctx.restore();
}

function cover(ctx, img, x, y, w, h) {
  const k = Math.max(w / img.width, h / img.height);
  const sw = w / k;
  const sh = h / k;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

function tape(ctx, cx, cy, w, deg, text = '') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((deg * Math.PI) / 180);
  let width = w;
  if (text) {
    ctx.font = hand(52);
    width = Math.min(w, Math.max(220, ctx.measureText(text).width + 80));
  }
  ctx.fillStyle = 'rgba(232,222,180,.93)';
  ctx.fillRect(-width / 2, text ? -36 : -24, width, text ? 72 : 48);
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (text) ctx.fillText(text, 0, 2, width - 30);
  ctx.restore();
}

/* Vue planche-contact : droite, plein cadre, sans bordure ni ombre. */
function frame(ctx, img, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  cover(ctx, img, x, y, w, h);
  ctx.restore();
}

/* Tirage papier (conservé pour le trombinoscope de la slide 3). */
function photo(ctx, img, x, y, w, h, deg) {
  tilted(ctx, x, y, w, h, deg, () => {
    ctx.shadowColor = 'rgba(0,0,0,.55)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#fbf8f0';
    ctx.fillRect(0, 0, w, h);
    ctx.shadowColor = 'transparent';
    cover(ctx, img, 14, 14, w - 28, h - 28);
  });
}

function lines(ctx, text, width) {
  const out = [];
  String(text).split('\n').forEach((paragraph) => {
    let line = '';
    paragraph.split(/\s+/).forEach((word) => {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > width) { out.push(line); line = word; } else line = next;
    });
    out.push(line);
  });
  return out;
}

/* Réduit le corps jusqu'à tenir dans la boîte ; coupe en dernier recours. */
function paragraph(ctx, text, x, y, w, h, size, color) {
  let s = size + 2;
  let rows;
  do {
    s -= 2;
    ctx.font = sans(s, 400);
    rows = lines(ctx, text, w);
  } while (rows.length * s * 1.4 > h && s > 28);
  const max = Math.floor(h / (s * 1.4));
  if (rows.length > max) rows = [...rows.slice(0, max - 1), `${rows[max - 1]}…`];
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  rows.forEach((row, i) => ctx.fillText(row, x, y + i * s * 1.4, w));
}

function ticketPage({ posterImg, ticket, images, note }) {
  const [canvas, ctx] = sheet();
  const [side] = images;

  // Vue 1 intégrée en bande verticale plein cadre entre les crénelages
  if (side?.img) {
    frame(ctx, side.img, 760, STRIP_TOP, 280, STRIP_H);
    if (side.caption) tape(ctx, 900, STRIP_TOP + 44, 320, -3, side.caption);
  }

  const source = drawTicket(posterImg, accentOf(posterImg), ticket);
  const w = 707;
  const h = (w * source.height) / source.width;
  const y = (H - h) / 2;
  tilted(ctx, 53, y, w, h, -1.2, () => {
    ctx.shadowColor = 'rgba(0,0,0,.6)';
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 24;
    ctx.drawImage(source, 0, 0, w, h);
  });
  tape(ctx, 400, y - 6, 190, -4);

  if (note) {
    ctx.save();
    ctx.translate(895, 960);
    ctx.rotate(-0.11);
    ctx.strokeStyle = RED;
    ctx.fillStyle = RED;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, 145, 100, 0, 0.15, Math.PI * 2.08);
    ctx.stroke();
    fit(ctx, note, serif, 100, 60, 250);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(note, 0, 4);
    ctx.restore();
  }
  return canvas;
}

/* [x, y, largeur, hauteur] selon le nombre d'images (droites, sans inclinaison). */
const LAYOUTS = [
  [],
  [[53, STRIP_TOP, W - 106, 896]],
  [[53, STRIP_TOP, W - 106, 438], [53, STRIP_TOP + 458, W - 106, 438]],
  [[53, STRIP_TOP, 477, 438], [550, STRIP_TOP, 477, 438], [53, STRIP_TOP + 458, W - 106, 438]],
];

function imagesPage({ images, comment }) {
  const [canvas, ctx] = sheet();
  const filled = images.slice(1).filter((item) => item.img);
  filled.forEach((item, i) => {
    const [x, y, w, h] = LAYOUTS[filled.length][i];
    frame(ctx, item.img, x, y, w, h);
    if (item.caption) {
      const deg = i % 2 ? 2.5 : -2.5;
      const cx = x + w / 2 + (filled.length === 3 && i === 2 ? 140 : 0);
      tape(ctx, cx, y + h - 18, Math.min(w + 48, 520), deg, item.caption);
    }
  });
  const top = filled.length ? 1000 : 90;
  const height = H - 75 - top;
  ctx.fillStyle = PAPER;
  ctx.fillRect(53, top, W - 106, height);
  paragraph(ctx, comment || 'Mon avis…', 93, top + 32, W - 186, height - 64, filled.length ? 42 : 58, INK);
  return canvas;
}

function castPage({ ticket, synopsis, people }) {
  const [canvas, ctx] = sheet();
  ctx.fillStyle = LIGHT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  fit(ctx, ticket.title, serif, 92, 52, W - 136);
  ctx.fillText(ticket.title, 68, 95, W - 136);
  paragraph(ctx, synopsis, 68, 215, W - 136, 250, 36, '#c9c6c0');
  const spots = [[67, 500, -2], [430, 500, 2], [793, 500, -1], [247, 910, 1], [610, 910, -2]];
  people.slice(0, 5).forEach((person, i) => {
    const [x, y, deg] = spots[i];
    if (person.img) photo(ctx, person.img, x, y, 220, 270, deg);
    else tilted(ctx, x, y, 220, 270, deg, () => {
      ctx.fillStyle = '#fbf8f0';
      ctx.fillRect(0, 0, 220, 270);
      ctx.fillStyle = '#8f8b84';
      ctx.fillRect(14, 14, 192, 242);
      ctx.fillStyle = '#5c5953';
      ctx.beginPath();
      ctx.arc(110, 105, 48, 0, Math.PI * 2);
      ctx.ellipse(110, 256, 80, 82, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    });
    tape(ctx, x + 110, y + 278, 300, -deg, person.name);
    ctx.font = sans(26, 400);
    ctx.fillStyle = '#a19e98';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(person.role, x + 110, y + 322, 290);
  });
  return canvas;
}

export async function renderCarousel(data) {
  await Promise.all([serif(80), sans(30, 400), sans(30), hand(52)]
    .map((font) => document.fonts.load(font))).catch(() => {});
  return [ticketPage(data), imagesPage(data), castPage(data)];
}