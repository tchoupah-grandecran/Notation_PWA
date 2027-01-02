/* Carrousel « carnet de collectionneur » en 4:5. */
import { accentOf, drawTicket, fit, junctionTeeth, sans, serif } from '../seance/storyBillet';

export const W = 1080;
export const H = 1350;
const LINE = 80;                              // interligne du carnet
const base = (k) => k * LINE - 3;             // ligne de base posée sur le k-ième trait
const INK = '#1b1917';
const RED = '#d24a32';
const hand = (s) => `600 ${s}px Caveat, cursive`;
const typed = (s, w = 400) => `${w} ${s}px "Courier Prime", Courier, monospace`;
const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

function notebook(side) {
  const canvas = canvasOf(W, H);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#eeefe6';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#b9cbd0';
  for (let y = LINE; y < H; y += LINE) ctx.fillRect(0, y - 3, W, 3);
  ctx.fillStyle = '#dc9b92';
  ctx.fillRect(133, 0, 3, H);
  // Perforations côté reliure : à gauche puis à droite, comme un carnet ouvert.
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

function ticketPage({ posterImg, ticket, images, note, number }, side) {
  const [canvas, ctx] = notebook(side);
  const source = drawTicket(posterImg, accentOf(posterImg), ticket);
  const w = 707;
  const h = (w * source.height) / source.width;
  const y = (H - h) / 2;

  // 1. Ellipse rouge et note dessinées EN DESSOUS du ticket
  if (note) {
    tilted(ctx, 750, 860, 290, 200, -6, () => {
      ctx.strokeStyle = RED;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(145, 100, 140, 96, 0, 0.15, Math.PI * 2.08);
      ctx.stroke();
      fit(ctx, note, hand, 136, 80, 240);
      write(ctx, note, 145, 130, ctx.font, { color: RED, align: 'center' });
    });
  }

  // 2. Préparer le ticket percé (vrai trou alpha, hors shadow du canvas principal)
  const cut = document.createElement('canvas');
  cut.width = w;
  cut.height = h;
  const cctx = cut.getContext('2d');
  cctx.drawImage(source, 0, 0, w, h);

  const sx = w / source.width;
  const sy = h / source.height;
  const teeth = junctionTeeth().map(([tx, top, tw, th]) => [
    tx * sx,
    top * sy,
    tw * sx,
    th * sy,
  ]);

  cctx.save();
  cctx.globalCompositeOperation = 'destination-out';
  teeth.forEach(([tx, top, tw, th]) => {
    cctx.fillRect(tx, top, tw, th);
  });
  cctx.restore();

  // 3. Ombre portée externe du billet + dessin du billet percé
  tilted(ctx, 73, y, w, h, -1.2, () => {
    shadow(ctx, 28, 18, 0.35);
    ctx.drawImage(cut, 0, 0);
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    // 4. Légère ombre interne uniquement sur les pourtours des créneaux
    teeth.forEach(([tx, top, tw, th]) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(tx, top, tw, th);
      ctx.clip();

      // Dégradé subtil en haut du trou (épaisseur du bord)
      const topShade = ctx.createLinearGradient(0, top, 0, top + Math.min(8, th));
      topShade.addColorStop(0, 'rgba(27,25,23,0.22)');
      topShade.addColorStop(1, 'rgba(27,25,23,0)');
      ctx.fillStyle = topShade;
      ctx.fillRect(tx, top, tw, th);

      // Liseré interne très léger sur les 4 bords de la dent
      ctx.strokeStyle = 'rgba(27,25,23,0.16)';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx, top, tw, th);
      ctx.restore();
    });
  });

  // 5. Scotch et polaroid par-dessus le ticket
  tape(ctx, 426, y, 190, -4);
  if (images[0]?.img) {
    polaroid(ctx, images[0], 727, 307, 320, 4);
    tape(ctx, 890, 310, 170, -6);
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

function opinionPage({ images, comment }, side) {
  const [canvas, ctx] = notebook(side);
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
  [[230, 230, 700, -2]],
  [[170, 90, 540, -4], [480, 600, 540, 3]],
  [[165, 60, 470, -4], [535, 150, 470, 4], [300, 650, 540, -2]],
];

function photosPage(filled, side) {
  const [canvas, ctx] = notebook(side);
  // Dessinées de la dernière à la première : aucune ne masque la légende de la précédente.
  filled.map((item, i) => [item, i]).reverse().forEach(([item, i]) => {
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
  const ear = w * 0.11;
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
    crease.addColorStop(0.45, 'rgba(0,0,0,.12)');
    crease.addColorStop(0.55, 'rgba(255,255,255,.16)');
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
  shadow(ctx, 8, -2, 0.22);
  ctx.fillStyle = '#e4ded0';
  ctx.fill();
  return canvas;
}

function sheetPage({ posterImg, ticket, synopsis, director, release, runtime, people }, side) {
  const [canvas, ctx] = notebook(side);
  // Tout le bloc (feuille, scotchs, affiche) est ramené vers la gauche, hors des perforations.
  ctx.translate(150, 100);
  ctx.scale(0.947, 0.947);
  ctx.translate(-158, -100);
  tilted(ctx, 158, 100, 865, 1116, 1.4, () => {
    ctx.scale(0.93, 0.93);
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
    const { rows, fits } = flow(ctx, synopsis, () => 560, 0, 6);
    rows.forEach(([row, k]) => {
      const text = !fits && k === rows[rows.length - 1][1] ? `${row}…` : row;
      write(ctx, text, 50, 904 + k * 40, typed(30), { max: 560 });
    });
    ctx.strokeStyle = 'rgba(140,90,40,.2)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(760, 150, 88, 0.4, 5.6);
    ctx.stroke();
  });
  tape(ctx, 183, 120, 170, -40);
  tape(ctx, 1000, 130, 170, 38);
  const flyer = wornPoster(posterImg, 272, 400);
  tilted(ctx, 770, 925, 272, 400, 8, () => {
    shadow(ctx, 26, 14, 0.4);
    ctx.drawImage(flyer, 0, 0);
  });
  tape(ctx, 930, 930, 130, -10);
  return canvas;
}

function actionPage({ posterImg, ticket, scale }, side) {
  const [canvas, ctx] = notebook(side);
  const cx = 608; // centre de la zone à droite de la marge
  write(ctx, 'Et toi, tu l’as vu ?', cx, base(3), serif(124), { align: 'center', max: 880 });
  write(ctx, 'Laisse ta trace dans mon carnet.', cx, base(4), sans(44, 400), { align: 'center', max: 880 });
  if (posterImg) {
    polaroid(ctx, { img: posterImg, caption: ticket.title }, cx - 215, 390, 430, -3);
    tape(ctx, cx, 394, 190, 4);
  }
  write(ctx, 'Ta note :', 207, base(13), hand(84), { color: RED });
  write(ctx, `/ ${scale}`, 900, base(13), hand(84), { color: RED });
  write(ctx, 'Ta scène préférée :', 207, base(14), hand(84), { color: RED });
  tilted(ctx, 258, 1185, 700, 100, -1.5, () => {
    ctx.fillStyle = 'rgba(226,212,160,.92)';
    ctx.fillRect(0, 0, 700, 100);
    write(ctx, 'Réponds en commentaire', 350, 65, sans(44), { align: 'center', max: 660 });
  });
  return canvas;
}

export async function renderCarousel(data) {
  await Promise.all([serif(80), sans(30, 400), sans(30), hand(52), typed(30), typed(30, 700)]
    .map((font) => document.fonts.load(font))).catch(() => {});
  const filled = data.images.slice(2).filter((item) => item.img);
  const pages = [
    (side) => ticketPage(data, side),
    (side) => opinionPage(data, side),
    ...(filled.length ? [(side) => photosPage(filled, side)] : []),
    (side) => sheetPage(data, side),
    (side) => actionPage(data, side),
  ];
  return pages.map((build, i) => build(i % 2 ? 'right' : 'left'));
}