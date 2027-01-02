/* Carrousel « carnet de collectionneur » en 4:5. */
import { accentOf, drawTicket, fit, sans, serif } from '../seance/storyBillet';

export const W = 1080;
export const H = 1350;
const LINE = 80;                              // interligne du carnet
const base = (k) => k * LINE - 8;             // ligne de base posée sur le k-ième trait
const INK = '#1b1917';
const RED = '#d24a32';
const hand = (s) => `600 ${s}px Caveat, cursive`;
const typed = (s, w = 400) => `${w} ${s}px "Courier Prime", Courier, monospace`;
const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

function notebook({ margin = true, holes = false } = {}) {
  const canvas = canvasOf(W, H);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#eeefe6';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#b9cbd0';
  for (let y = LINE; y < H; y += LINE) ctx.fillRect(0, y - 3, W, 3);
  if (margin) {
    ctx.fillStyle = '#dc9b92';
    ctx.fillRect(133, 0, 3, H);
  }
  if (holes) {
    ctx.fillStyle = '#242220';
    for (let y = 137; y < H; y += 240) {
      ctx.beginPath();
      ctx.arc(33, y, 17, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return [canvas, ctx];
}

function write(ctx, text, x, y, font, { color = INK, align = 'left', max } = {}) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y, max);
}

function tilted(ctx, x, y, w, h, deg, draw) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.translate(-w / 2, -h / 2);
  draw();
  ctx.restore();
}

function shadow(ctx, blur = 24, offset = 12, alpha = 0.3) {
  ctx.shadowColor = `rgba(0,0,0,${alpha})`;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetY = offset;
}

function cover(ctx, img, x, y, w, h) {
  const k = Math.max(w / img.width, h / img.height);
  ctx.drawImage(img, (img.width - w / k) / 2, (img.height - h / k) / 2, w / k, h / k, x, y, w, h);
}

function tape(ctx, x, y, w, deg) {
  tilted(ctx, x - w / 2, y - 26, w, 52, deg, () => {
    ctx.fillStyle = 'rgba(226,212,160,.82)';
    ctx.fillRect(0, 0, w, 52);
  });
}

/* Polaroid : bords fins, image carrée, menton large pour la légende. */
function polaroid(ctx, { img, caption }, x, y, w, deg) {
  const side = w * 0.055;
  const top = w * 0.065;
  const size = w - side * 2;
  const h = w * 1.2;
  tilted(ctx, x, y, w, h, deg, () => {
    shadow(ctx, 30, 16);
    ctx.fillStyle = '#fbf9f4';
    ctx.fillRect(0, 0, w, h);
    ctx.shadowColor = 'transparent';
    cover(ctx, img, side, top, size, size);
    ctx.strokeStyle = 'rgba(0,0,0,.18)';
    ctx.lineWidth = 2;
    ctx.strokeRect(side, top, size, size);
    if (caption) {
      write(ctx, caption, w / 2, top + size + (h - top - size) * 0.64, hand(Math.max(40, w * 0.11)), { align: 'center', max: size });
    }
  });
}

function ticketPage({ posterImg, ticket, images, note, number }) {
  const [canvas, ctx] = notebook({ holes: true });
  const source = drawTicket(posterImg, accentOf(posterImg), ticket);
  const w = 707;
  const h = (w * source.height) / source.width;
  const y = (H - h) / 2;
  tilted(ctx, 73, y, w, h, -1.2, () => {
    shadow(ctx, 28, 18, 0.4);
    ctx.drawImage(source, 0, 0, w, h);
  });
  tape(ctx, 426, y, 190, -4);
  write(ctx, 'Carnet', 925, base(2), serif(72), { align: 'center' });
  if (number) write(ctx, `n° ${number}`, 925, base(3), serif(72), { align: 'center' });
  if (images[0]?.img) {
    polaroid(ctx, images[0], 727, 307, 320, 4);
    tape(ctx, 890, 310, 170, -6);
  }
  if (note) {
    tilted(ctx, 750, 860, 290, 200, -6, () => {
      ctx.strokeStyle = RED;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(145, 100, 140, 96, 0, 0.15, Math.PI * 2.08);
      ctx.stroke();
      fit(ctx, note, serif, 100, 60, 240);
      write(ctx, note, 145, 130, ctx.font, { color: RED, align: 'center' });
    });
  }
  return canvas;
}

/* Découpe le texte ligne par ligne, chaque ligne ayant sa propre largeur. */
function flow(ctx, text, widthOf, first, last) {
  const rows = [];
  let k = first;
  let fits = true;
  String(text).split('\n').forEach((part) => {
    let row = '';
    part.split(/\s+/).filter(Boolean).forEach((word) => {
      const next = row ? `${row} ${word}` : word;
      if (row && ctx.measureText(next).width > widthOf(k)) {
        rows.push([row, k]);
        k += 1;
        row = word;
      } else row = next;
    });
    if (row) rows.push([row, k]);
    k += 1;
  });
  if (rows.some(([, line]) => line > last)) fits = false;
  return { rows: rows.filter(([, line]) => line <= last), fits };
}

function opinionPage({ images, comment }) {
  const [canvas, ctx] = notebook();
  write(ctx, 'Mon avis', 167, base(2), serif(116));
  const picture = images[1]?.img ? images[1] : null;
  const box = { x: 590, y: 750, w: 440 };
  // Les lignes à hauteur de la photo s'arrêtent avant elle, les autres vont au bout.
  const widthOf = (k) => (picture && base(k) + 14 > box.y - 24 ? box.x - 167 - 36 : W - 167 - 50);
  let size = 48;
  let result;
  do {
    ctx.font = sans(size, 400);
    result = flow(ctx, comment || 'Mon avis…', widthOf, 3, 16);
    size -= 2;
  } while (!result.fits && size >= 34);
  result.rows.forEach(([row, k]) => write(ctx, row, 167, base(k), ctx.font, { max: widthOf(k) }));
  if (picture) {
    polaroid(ctx, picture, box.x, box.y, box.w, 3);
    tape(ctx, box.x + box.w / 2, box.y + 4, 190, -4);
  }
  return canvas;
}

/* [x, y, largeur, inclinaison] selon le nombre de photos. */
const LAYOUTS = [
  [],
  [[190, 230, 700, -2]],
  [[60, 90, 560, -4], [450, 590, 560, 3]],
  [[53, 60, 500, -4], [527, 150, 500, 4], [247, 650, 550, -2]],
];

function photosPage(filled) {
  const [canvas, ctx] = notebook({ margin: false });
  filled.forEach((item, i) => {
    const [x, y, w, deg] = LAYOUTS[filled.length][i];
    polaroid(ctx, item, x, y, w, deg);
    tape(ctx, x + w / 2, y + 4, 180, i % 2 ? -5 : 3);
  });
  return canvas;
}

/* Affiche volante : sans marge, coin bas gauche écorné, plis d'usage. */
function wornPoster(img, w, h) {
  const canvas = canvasOf(w, h);
  const ctx = canvas.getContext('2d');
  const ear = w * 0.22;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, h);
  ctx.lineTo(ear, h);
  ctx.lineTo(0, h - ear);
  ctx.closePath();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#4a3a30';
  ctx.fillRect(0, 0, w, h);
  if (img) cover(ctx, img, 0, 0, w, h);
  [[0.35, 0], [0, 0.55]].forEach(([fx, fy]) => {
    const x = fx * w;
    const y = fy * h;
    const crease = fx ? ctx.createLinearGradient(x - 8, 0, x + 8, 0) : ctx.createLinearGradient(0, y - 8, 0, y + 8);
    crease.addColorStop(0, 'rgba(0,0,0,0)');
    crease.addColorStop(0.45, 'rgba(0,0,0,.22)');
    crease.addColorStop(0.55, 'rgba(255,255,255,.28)');
    crease.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = crease;
    ctx.fillRect(0, 0, w, h);
  });
  ctx.restore();
  // Le dos du papier, replié sur l'affiche.
  ctx.beginPath();
  ctx.moveTo(0, h - ear);
  ctx.lineTo(ear, h);
  ctx.lineTo(ear * 0.92, h - ear * 0.92);
  ctx.closePath();
  shadow(ctx, 12, -4, 0.45);
  ctx.fillStyle = '#d9d2c1';
  ctx.fill();
  return canvas;
}

function sheetPage({ posterImg, ticket, synopsis, director, release, runtime, people }) {
  const [canvas, ctx] = notebook({ margin: false });
  tilted(ctx, 70, 70, 930, 1200, 1.4, () => {
    shadow(ctx);
    ctx.fillStyle = '#f3e9c9';
    ctx.fillRect(0, 0, 930, 1200);
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 5;
    ctx.strokeRect(50, 50, 830, 84);
    write(ctx, 'FEUILLE DE SERVICE', 465, 108, typed(48, 700), { align: 'center' });
    ctx.lineWidth = 2;
    [['FILM', ticket.title], ['RÉAL.', director], ['SORTIE', release], ['DURÉE', runtime]].forEach(([label, value], i) => {
      const y = 170 + i * 62;
      ctx.strokeRect(50, y, 830, 62);
      ctx.strokeRect(50, y, 220, 62);
      write(ctx, label, 66, y + 42, typed(32, 700));
      write(ctx, value || '—', 288, y + 42, typed(32), { max: 575 });
    });
    write(ctx, 'DISTRIBUTION', 50, 476, typed(34, 700));
    people.slice(0, 4).forEach((person, i) => {
      const x = 50 + i * 214;
      ctx.fillStyle = '#a9a69d';
      ctx.fillRect(x, 500, 188, 220);
      if (person.img) cover(ctx, person.img, x, 500, 188, 220);
      write(ctx, person.name, x + 94, 756, typed(26, 700), { align: 'center', max: 200 });
      write(ctx, person.role, x + 94, 788, typed(24), { align: 'center', max: 200 });
    });
    write(ctx, 'SYNOPSIS', 50, 856, typed(34, 700));
    ctx.font = typed(30);
    // Colonne étroite : l'affiche occupe le coin droit.
    const { rows, fits } = flow(ctx, synopsis, () => 590, 0, 6);
    rows.forEach(([row, k]) => {
      const text = !fits && k === rows[rows.length - 1][1] ? `${row}…` : row;
      write(ctx, text, 50, 904 + k * 40, typed(30), { max: 590 });
    });
    ctx.strokeStyle = 'rgba(140,90,40,.2)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(760, 150, 88, 0.4, 5.6);
    ctx.stroke();
  });
  tape(ctx, 100, 95, 180, -40);
  tape(ctx, 975, 90, 180, 38);
  const flyer = wornPoster(posterImg, 300, 440);
  tilted(ctx, 742, 868, 300, 440, 8, () => {
    shadow(ctx, 26, 14, 0.4);
    ctx.drawImage(flyer, 0, 0);
  });
  tape(ctx, 900, 870, 140, -10);
  return canvas;
}

function actionPage({ scale }) {
  const [canvas, ctx] = notebook();
  write(ctx, 'Et toi ?', 167, base(3), serif(164));
  write(ctx, 'Tu l’as vu ? Coche ta case', 167, base(5), sans(50, 400));
  write(ctx, 'en commentaire.', 167, base(6), sans(50, 400));
  ['Coup de cœur', 'Mitigé', 'Pas encore vu'].forEach((label, i) => {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.strokeRect(207, base(8 + i) - 46, 50, 50);
    write(ctx, label, 300, base(8 + i), sans(50, 400));
  });
  write(ctx, '✓', 205, base(8), hand(100), { color: RED });
  tilted(ctx, 167, base(12) - 80, 700, 100, -3, () => {
    write(ctx, `Et ta note sur ${scale} ?`, 0, 80, hand(92), { color: RED });
  });
  tilted(ctx, 167, 1105, 830, 140, -2, () => {
    ctx.fillStyle = 'rgba(226,212,160,.92)';
    ctx.fillRect(0, 0, 830, 140);
    write(ctx, 'Commente · Partage · Enregistre', 415, 85, sans(44), { align: 'center', max: 790 });
  });
  return canvas;
}

export async function renderCarousel(data) {
  await Promise.all([serif(80), sans(30, 400), sans(30), hand(52), typed(30), typed(30, 700)]
    .map((font) => document.fonts.load(font))).catch(() => {});
  const filled = data.images.slice(2).filter((item) => item.img);
  return [
    ticketPage(data),
    opinionPage(data),
    ...(filled.length ? [photosPage(filled)] : []),
    sheetPage(data),
    actionPage(data),
  ];
}