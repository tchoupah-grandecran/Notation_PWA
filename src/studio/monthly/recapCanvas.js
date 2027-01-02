/* ─── Helpers locaux de mise en page & données ────────────────────────────── */

const galinoyFont = (size) => `600 ${size}px Galinoy, Caveat, cursive`;

function isTruthyTag(val) {
  if (val === true || val === 1) return true;
  if (typeof val === 'string') {
    const n = val
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();
    return ['1', 'true', 'oui', 'yes', 'capucine', 'capucines'].includes(n);
  }
  return false;
}

function getDayOfMonth(film) {
  if (!film) return null;
  if (film.date && typeof film.date === 'object' && Number.isFinite(film.date.day)) {
    return film.date.day;
  }
  const raw = String(film.date ?? film.watchedOn ?? '').trim();
  let match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);
  if (match) return Number(match[1]);
  match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (match) return Number(match[3]);
  return null;
}

function clearCanvasShadow(ctx) {
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
}

/* ─── PAGE 1 — Couverture sandwich organique ───────────────────────────────── */

function coverPage(data, side) {
  const { monthLabel, stats = {}, heroType, heroNote, filmsWithImg = [] } = data;
  const [canvas, ctx] = notebook(side);

  write(ctx, 'mon carnet ciné', 167, base(1), galinoyFont(44), { color: RED });
  stamp(ctx, String(monthLabel || '').toUpperCase(), W - 330, 56, 5);

  const ordered = [...filmsWithImg.slice(0, 20)].reverse();
  const count = ordered.length;
  const areaLeft = side === 'left' ? 54 : 44;
  const areaRight = side === 'right' ? W - 64 : W - 36;
  const areaW = areaRight - areaLeft;
  const paperCenterX = (MARGIN_X + W) / 2;

  const useSandwich = count >= 6;
  const topItems = useSandwich ? ordered.slice(0, Math.ceil(count / 2)) : ordered;
  const botItems = useSandwich ? ordered.slice(Math.ceil(count / 2)) : [];

  // Taille strictement identique pour les 2 vagues (varie uniquement selon le volume).
  const maxRowCount = useSandwich ? Math.max(topItems.length, botItems.length) : count;
  const ticketW = useSandwich
    ? (maxRowCount <= 4 ? 292 : maxRowCount <= 7 ? 245 : 215)
    : (count <= 3 ? 375 : 308);
  const ticketH = Math.round(ticketW * 1.26);

  const tilts = [-6, 5, -4, 6, -3, 7, -5, 4, -2, 5];

  const drawWaveRow = (items, yBase, tw, th, rowOffset, waveCycles, waveAmp, maxBottomY = Infinity) => {
    const n = items.length;
    if (!n) return;
    const maxStep = tw * 0.56;
    const stepX = n > 1 ? Math.min(maxStep, (areaW - tw * 0.72) / (n - 1)) : 0;
    const span = tw + stepX * (n - 1);
    const startX = areaLeft + Math.max(0, (areaW - span) / 2);

    items.forEach((item, idx) => {
      const i = idx + rowOffset;
      const t = n > 1 ? idx / (n - 1) : 0.5;
      const waveY = Math.sin((t * waveCycles + rowOffset * 0.17) * Math.PI * 2) * waveAmp;
      const jitterY = seededJitter(i * 3.1 + 1.7) * 20;
      const jitterX = seededJitter(i * 5.7 + 4.2) * 14;
      const deg = tilts[i % tilts.length] * 0.4 + seededJitter(i * 9.3 + 2.4) * 7.5;

      const x = Math.max(areaLeft, Math.min(areaRight - tw, startX + idx * stepX + jitterX));
      const rawY = yBase + waveY + jitterY;
      const y = Math.min(rawY, maxBottomY - th);
      const title = item.film?.titre || item.film?.title || '';
      const ticket = posterTicket(item.img, tw, th, title);

      tilted(ctx, x, y, tw, th, deg, () => {
        shadow(ctx, 22, 11, 0.28);
        ctx.drawImage(ticket, 0, 0);
        clearCanvasShadow(ctx);
      });
    });
  };

  // Préparation de la stat centrale
  const voPct = stats.voPercent ?? stats.voPercentage ?? null;
  const totalMin = stats.totalMinutes ?? stats.totalDuration ?? 0;
  let label = '';
  let sub = '';

  if (heroType === 'films') {
    label = String(stats.totalFilms ?? stats.sessionCount ?? 0);
    sub = 'séances ce mois-ci';
  } else if (heroType === 'vo') {
    label = voPct == null ? '—' : `${voPct}% VO`;
    sub = 'en version originale';
  } else {
    label = `${Math.round(totalMin / 60)}h`;
    sub = 'dans le noir';
  }

  const statLine = useSandwich ? 9 : (count <= 2 ? 13 : 12);
  const statY = base(statLine);
  const subY = base(statLine + 1);
  const statFont = serif(168);
  ctx.font = statFont;
  const rawW = ctx.measureText(label).width;
  const maxStatW = 460;
  const statW = Math.min(rawW, maxStatW);
  const statX = paperCenterX - statW / 2;
  const noteText = heroNote || autoPunchline(stats);

  // Calque 1 : chiffre + légende
  write(ctx, label, statX, statY, statFont, { color: INK, max: maxStatW });
  fit(ctx, sub, hand, 46, 30, areaW);
  write(ctx, sub, paperCenterX, subY, ctx.font, { color: INK, align: 'center', max: areaW });

  // Calque 2 : ellipse rouge au stylo (sous les billets)
  penCircle(
    ctx,
    statX + statW / 2,
    statY - 56,
    Math.max(138, statW * 0.65),
    102,
    -5,
  );

  // Calque 3 : vague du haut
  drawWaveRow(topItems, useSandwich ? 195 : 230, ticketW, ticketH, 0, useSandwich ? 1.35 : 1.15, 34);

  // Calque 4 : 2e vague (bornée à base(11) * 1.02 max et 60% entre base(15) et base(16))
  if (useSandwich && botItems.length > 0) {
    const base11Cap = base(11) * 1.02;
    const botYBase = Math.min(837, base11Cap);
    const band15to16 = base(16) - base(15);
    const maxBottomY = base(15) + band15to16 * 0.6;
    drawWaveRow(botItems, botYBase, ticketW, ticketH, topItems.length, 1.55, 36, maxBottomY);
  }

  // Phrase personnalisée posée sur la dernière ligne
  fit(ctx, noteText, hand, 52, 34, W - MARGIN_X - 64);
  write(ctx, noteText, 167, base(16), ctx.font, { color: RED, max: W - MARGIN_X - 64 });

  return canvas;
}

/* ─── PAGE 2 — Bilan du mois (reçus + thermomètre + sticker Capucines) ────── */

function drawStatReceipt(ctx, x, y, w, h, deg, { label, value, sub, note, tint = '#f7f4ec' }) {
  tilted(ctx, x, y, w, h, deg, () => {
    shadow(ctx, 14, 8, 0.22);
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h - 7);

    const steps = 14;
    for (let i = steps; i >= 0; i--) {
      const px = (w / steps) * i;
      const py = h - (i % 2 === 0 ? 7 : 0);
      ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    clearCanvasShadow(ctx);

    ctx.strokeStyle = 'rgba(27,25,23,0.08)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    write(ctx, String(label).toUpperCase(), w / 2, 34, typed(19, 700), {
      color: 'rgba(27,25,23,0.68)',
      align: 'center',
      max: w - 26,
    });

    fit(ctx, String(value), serif, 56, 28, w - 28);
    write(ctx, String(value), w / 2, h * 0.56, ctx.font, {
      color: INK,
      align: 'center',
      max: w - 28,
    });

    if (sub) {
      write(ctx, String(sub), w / 2, h * 0.75, typed(17, 600), {
        color: 'rgba(27,25,23,0.65)',
        align: 'center',
        max: w - 26,
      });
    }

    if (note) {
      write(ctx, String(note), w / 2, h - 22, hand(25), {
        color: RED,
        align: 'center',
        max: w - 24,
      });
    }
  });

  tape(ctx, x + w / 2 - 42, y - 14, 84, deg * 0.6 - 2);
}

function drawCapucinesSticker(ctx, cx, cy, r, logoImg) {
  ctx.save();
  shadow(ctx, 14, 8, 0.25);

  if (logoImg) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#fbf8f0';
    ctx.fill();
    ctx.clip();
    ctx.drawImage(logoImg, cx - r * 0.92, cy - r * 0.92, r * 1.84, r * 1.84);
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#fbf8f0';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#d99a2b';
  ctx.stroke();

  clearCanvasShadow(ctx);
  ctx.beginPath();
  ctx.arc(cx, cy, r - 11, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(217,154,43,0.45)';
  ctx.stroke();

  write(ctx, 'LES CAPUCINES', cx, cy - 16, typed(14, 700), {
    color: '#8f4710',
    align: 'center',
    max: r * 1.65,
  });
  write(ctx, '✦', cx, cy + 12, serif(26), {
    color: '#d96923',
    align: 'center',
  });
  write(ctx, 'DU CINÉMA', cx, cy + 36, typed(13, 700), {
    color: '#8f4710',
    align: 'center',
    max: r * 1.65,
  });
  ctx.restore();
}

function statsPage(data, side) {
  const {
    stats = {},
    heroType,
    filmsWithImg = [],
    capucinesLogo = null,
  } = data;

  const [canvas, ctx] = notebook(side);
  write(ctx, 'bilan du mois', 167, base(1), galinoyFont(46), { color: RED });

  const totalFilms = stats.totalFilms ?? stats.sessionCount ?? filmsWithImg.length ?? 0;
  const uniqueFilms = stats.uniqueFilms ?? stats.uniqueFilmCount ?? null;
  const voPercent = stats.voPercent ?? stats.voPercentage ?? null;
  const voCount = stats.voCount ?? null;
  const avgRating = stats.averageRating ?? stats.avgRating ?? null;
  const ratedCount = stats.ratedSessionCount ?? stats.ratedCount ?? 0;
  const ratingScale = Number(stats.ratingScale) === 10 ? 10 : 5;

  const favoriteCinema =
    (typeof stats.topRoom === 'string' ? stats.topRoom : stats.topRoom?.name) ||
    stats.favoriteCinema ||
    null;
  const favoriteCinemaCount = stats.topRoom?.count ?? stats.favoriteCinemaCount ?? null;
  const favoriteSeat =
    (typeof stats.favoriteSeat === 'string' ? stats.favoriteSeat : stats.favoriteSeat?.name) ||
    null;

  const capucinesCount =
    data.capucinesCount ??
    stats.capucineCount ??
    filmsWithImg.filter((item) => isTruthyTag(item.film?.capucine ?? item.film?.capucines ?? item.film?.isCapucines)).length;

  const totalMin = Math.round(stats.totalMinutes ?? stats.totalDuration ?? 0);
  const totalH = Math.floor(totalMin / 60);
  const totalM = totalMin % 60;
  const avgMin = stats.averageDurationMinutes ?? (totalFilms ? Math.round(totalMin / totalFilms) : 0);
  const avgH = Math.floor(avgMin / 60);
  const avgM = avgMin % 60;
  const totalStr = totalM ? `${totalH}h ${String(totalM).padStart(2, '0')}m` : `${totalH}h`;
  const avgStr = avgH ? `${avgH}h${String(avgM).padStart(2, '0')}` : `${avgM} min`;

  const cards = [];

  if (heroType !== 'films') {
    cards.push({
      label: 'Séances',
      value: String(totalFilms),
      sub: uniqueFilms ? `${uniqueFilms} films uniques` : 'dans le mois',
      note: totalFilms >= 12 ? 'gros mois !' : 'beau rythme',
      tint: '#f8f5ee',
    });
  }

  if (heroType !== 'vo') {
    cards.push({
      label: 'Version originale',
      value: voPercent == null ? '—' : `${voPercent}%`,
      sub: voCount != null ? `${voCount} séances en VO` : 'ratio VO / VF',
      note: (voPercent || 0) >= 70 ? 'cinéphile assumé' : null,
      tint: '#f4f0e4',
    });
  }

  if (heroType === 'duration') {
    cards.push({
      label: 'Temps moyen',
      value: avgStr,
      sub: 'par séance',
      note: avgMin >= 130 ? 'format long !' : null,
      tint: '#f1e7d5',
    });
  } else {
    cards.push({
      label: 'Temps passé',
      value: totalStr,
      sub: `moy. ${avgStr} / séance`,
      note: null,
      tint: '#f1e7d5',
    });
  }

  cards.push({
    label: 'Note moyenne',
    value: avgRating != null ? `${Number(avgRating).toFixed(1).replace('.', ',')}/${ratingScale}` : '—',
    sub: ratedCount ? `sur ${ratedCount} notes` : 'ressenti du mois',
    note: avgRating != null && (ratingScale === 10 ? avgRating >= 8 : avgRating >= 4) ? 'un grand cru' : null,
    tint: '#f7f4ec',
  });

  if (favoriteCinema || favoriteSeat) {
    cards.push({
      label: favoriteSeat ? 'Salle & siège' : 'Salle fétiche',
      value: favoriteCinema || '—',
      sub: favoriteSeat
        ? `siège favori : ${favoriteSeat}`
        : (favoriteCinemaCount ? `${favoriteCinemaCount} visites` : ''),
      note: null,
      tint: '#f3f1e8',
    });
  }

  const positions = [
    { x: 145, y: 155, w: 300, h: 205, deg: -3.2 },
    { x: 525, y: 135, w: 340, h: 215, deg: 2.6 },
    { x: 225, y: 405, w: 325, h: 200, deg: -1.8 },
    { x: 600, y: 405, w: 310, h: 195, deg: 3.1 },
    { x: 355, y: 615, w: 360, h: 165, deg: -1.2 },
  ];

  cards.slice(0, positions.length).forEach((card, i) => {
    const pos = positions[i];
    drawStatReceipt(ctx, pos.x, pos.y, pos.w, pos.h, pos.deg, card);
  });

  // Thermomètre / rythme du mois (sans new Date(JJ/MM/AAAA))
  const weekCounts = Array.isArray(stats.weeklyCounts) && stats.weeklyCounts.length >= 4
    ? stats.weeklyCounts.slice(0, 4)
    : (() => {
        const w = [0, 0, 0, 0];
        filmsWithImg.forEach((item) => {
          const day = getDayOfMonth(item.film);
          if (day !== null) {
            const idx = Math.min(3, Math.floor((day - 1) / 7));
            w[idx] += 1;
          }
        });
        return w;
      })();

  const maxWeek = Math.max(1, ...weekCounts);
  const peakIdx = weekCounts.indexOf(maxWeek);

  const chartX = 165;
  const chartW = 730;
  const chartTop = 890;
  const chartBaseY = 1045;

  write(ctx, 'RYTHME DU MOIS', chartX, 825, typed(28, 700), { color: RED });
  write(ctx, 'Mon thermomètre cinéma', chartX, 862, hand(34), { color: INK });

  ctx.save();
  ctx.strokeStyle = 'rgba(27,25,23,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(chartX, chartBaseY);
  ctx.lineTo(chartX + chartW, chartBaseY);
  ctx.stroke();

  const pts = weekCounts.map((val, i) => ({
    x: chartX + 60 + i * ((chartW - 120) / 3),
    y: chartBaseY - 18 - (val / maxWeek) * (chartBaseY - chartTop - 18),
    val,
  }));

  ctx.strokeStyle = '#3a3530';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 0; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) / 2;
    ctx.bezierCurveTo(midX, pts[i].y, midX, pts[i + 1].y, pts[i + 1].x, pts[i + 1].y);
  }
  ctx.stroke();

  pts.forEach((p, i) => {
    ctx.strokeStyle = 'rgba(27,25,23,0.75)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, chartBaseY - 7);
    ctx.lineTo(p.x, chartBaseY + 7);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(p.x, p.y, i === peakIdx ? 9 : 6, 0, Math.PI * 2);
    ctx.fillStyle = i === peakIdx ? RED : INK;
    ctx.fill();

    write(ctx, `${p.val} film${p.val > 1 ? 's' : ''}`, p.x, p.y - 18, hand(29), {
      color: i === peakIdx ? RED : INK,
      align: 'center',
    });

    write(ctx, `Sem. ${i + 1}`, p.x, chartBaseY + 34, typed(21, 600), {
      color: 'rgba(27,25,23,0.75)',
      align: 'center',
    });
  });
  ctx.restore();

  if (capucinesCount > 0) {
    drawStatReceipt(ctx, 430, 1140, 290, 96, -2.2, {
      label: 'sélection festival',
      value: `${capucinesCount} film${capucinesCount > 1 ? 's' : ''} vu${capucinesCount > 1 ? 's' : ''}`,
      tint: '#f8f5ee',
    });
    drawCapucinesSticker(ctx, 845, 1185, 86, capucinesLogo);
  }

  return canvas;
}

/* ─── PAGES SÉANCES — Stickers vinyle + billets 2:3 + commentaires complets ── */

function drawStickerBadge(ctx, x, y, w, h, deg, seed, drawContent) {
  const rPos = seededJitter(seed * 3.7 + 1.3);
  const rRot = seededJitter(seed * 5.9 + 2.7);
  const rFault = seededJitter(seed * 13.1 + 7.9);

  const hasMisalign = rFault > 0.62;
  const hasFold = rFault < -0.68;

  const jx = rPos * (hasMisalign ? 12 : 3);
  const jy = seededJitter(seed * 8.1 + 4.1) * (hasMisalign ? 9 : 2.5);
  const rot = deg + rRot * (hasMisalign ? 11.5 : 2.8);

  const pad = 6;
  const r = 13;
  const totalW = w + pad * 2;
  const totalH = h + pad * 2;

  tilted(ctx, x + jx, y + jy, totalW, totalH, rot, () => {
    ctx.save();

    ctx.beginPath();
    ctx.roundRect(0, 0, totalW, totalH, r);
    ctx.fillStyle = '#fbf8f0';
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.translate(pad, pad);
    drawContent(w, h);

    const sheen = ctx.createLinearGradient(-w * 0.4, -h * 0.6, w * 1.1, h * 1.2);
    sheen.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
    sheen.addColorStop(0.36, 'rgba(255, 255, 255, 0.04)');
    sheen.addColorStop(0.48, 'rgba(255, 255, 255, 0.28)');
    sheen.addColorStop(0.56, 'rgba(255, 255, 255, 0.06)');
    sheen.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(-pad, -pad, totalW, totalH);

    if (hasFold) {
      const fold = 18;
      ctx.beginPath();
      ctx.moveTo(totalW - fold, -pad);
      ctx.lineTo(totalW + pad, -pad);
      ctx.lineTo(totalW + pad, -pad + fold);
      ctx.closePath();
      ctx.fillStyle = '#e7e2d5';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(totalW - fold, -pad);
      ctx.lineTo(totalW + pad, -pad + fold);
      ctx.strokeStyle = 'rgba(27, 25, 23, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.restore();

    ctx.strokeStyle = 'rgba(27, 25, 23, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(0, 0, totalW, totalH, r);
    ctx.stroke();

    ctx.restore();
  });
}

function drawFilmTagsOnPaper(ctx, x, y, film = {}, seedBase = 0) {
  let cursorX = x;
  const isFavorite = Boolean(
    film.isFavorite || film.explicitHeart || film.coupDeCoeur || film.heart || film.favorite
  );
  const isCapucines = isTruthyTag(film.capucine ?? film.capucines ?? film.isCapucines);

  if (isFavorite) {
    const w = 186;
    const h = 42;
    drawStickerBadge(ctx, cursorX, y - 34, w, h, -3.5, seedBase + 1.1, (sw, sh) => {
      ctx.fillStyle = RED;
      ctx.beginPath();
      ctx.roundRect(0, 0, sw, sh, 8);
      ctx.fill();

      write(ctx, '♥ COUP DE CŒUR', sw / 2, sh * 0.68, typed(18, 700), {
        color: '#fbf8f0',
        align: 'center',
        max: sw - 16,
      });
    });
    cursorX += w + 28;
  }

  if (isCapucines) {
    const w = 176;
    const h = 42;
    drawStickerBadge(ctx, cursorX, y - 34, w, h, 3.2, seedBase + 2.7, (sw, sh) => {
      ctx.fillStyle = '#f4e7cb';
      ctx.beginPath();
      ctx.roundRect(0, 0, sw, sh, 8);
      ctx.fill();

      ctx.strokeStyle = 'rgba(143, 71, 16, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();

      write(ctx, '✦ CAPUCINES', sw / 2, sh * 0.68, typed(18, 700), {
        color: '#8f4710',
        align: 'center',
        max: sw - 16,
      });
    });
  }
}

function drawFilmEntry(ctx, item, { x, y, baseStart, deg, compact, seedIndex = 0 }) {
  const { img, film = {} } = item;
  const title = film.titre || film.title || 'Sans titre';
  const note = film.note ?? film.rating ?? null;
  const comment = String(film.commentaire ?? film.comment ?? film.review ?? '').trim();
  const meta = [
    film.salle || film.cinema,
    (film.siege || film.seat) ? `siège ${film.siege || film.seat}` : null,
    film.langueRaw || (film.language === 'vo' ? 'VO' : null),
  ].filter(Boolean).join(' · ');

  const ticketW = compact ? 220 : 280;
  const ticketH = Math.round(ticketW * 1.5);

  const ticket = posterTicket(img, ticketW, ticketH, title);
  tilted(ctx, x, y, ticketW, ticketH, deg, () => {
    shadow(ctx, 18, 11, 0.26);
    ctx.drawImage(ticket, 0, 0);
    clearCanvasShadow(ctx);
  });

  const r1 = seededJitter(seedIndex * 7.3 + 1.1);
  const r2 = seededJitter(seedIndex * 11.7 + 2.9);
  const r3 = seededJitter(seedIndex * 17.1 + 4.3);
  const tapeW = 88 + Math.round((r1 + 1) * 18);
  const onBottom = r2 > 0.55;
  const tapeX = x + ticketW * (0.14 + (r1 + 1) * 0.30) - tapeW * 0.5;
  const tapeY = onBottom ? y + ticketH - 12 + r3 * 4 : y - 14 + r3 * 6;
  const tapeDeg = deg + r2 * 18;
  tape(ctx, tapeX, tapeY, tapeW, tapeDeg);

  const textX = x + ticketW + 46;
  const rightLimit = W - 56;
  const textMaxW = rightLimit - textX;
  const hasTags = Boolean(
    film.isFavorite ||
    film.explicitHeart ||
    film.coupDeCoeur ||
    film.heart ||
    film.favorite ||
    isTruthyTag(film.capucine ?? film.capucines ?? film.isCapucines)
  );

  let line = baseStart;

  if (hasTags) {
    drawFilmTagsOnPaper(ctx, textX, base(line), film, seedIndex * 10);
    line += 1;
  }

  fit(ctx, title, serif, compact ? 42 : 50, 28, textMaxW - 125);
  write(ctx, title, textX, base(line), ctx.font, { color: INK, max: textMaxW - 125 });

  if (note != null && note !== '') {
    const scale = film.ratingScale === 10 ? 10 : 5;
    const noteLabel = typeof note === 'number' ? `${note}/${scale}` : String(note);
    const cx = rightLimit - 56;
    const cy = base(line) - 18;
    penCircle(ctx, cx, cy, 58, 34, -4);
    write(ctx, noteLabel, cx, base(line) - 4, hand(34), { color: RED, align: 'center' });
  }

  line += 1;

  if (meta) {
    write(ctx, meta.toUpperCase(), textX, base(line), typed(18, 700), {
      color: 'rgba(27,25,23,0.58)',
      max: textMaxW,
    });
    line += 1;
  }

  if (comment) {
    const wrapLines = (fontSize) => {
      ctx.font = hand(fontSize);
      const words = comment.split(/\s+/);
      const lines = [];
      let current = '';
      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (ctx.measureText(candidate).width <= textMaxW) {
          current = candidate;
        } else {
          if (current) lines.push(current);
          current = word;
        }
      }
      if (current) lines.push(current);
      return lines;
    };

    const maxAvailableLines = Math.max(2, (compact ? (baseStart + 5) : 15) - line + 1);
    let fontSize = compact ? 34 : 38;
    let lines = wrapLines(fontSize);

    while (lines.length > maxAvailableLines && fontSize > 20) {
      fontSize -= 2;
      lines = wrapLines(fontSize);
    }

    lines.forEach((txt, idx) => {
      write(ctx, txt, textX, base(line + idx), hand(fontSize), {
        color: INK,
        max: textMaxW,
      });
    });
  }
}

function filmEntriesPage(entries, pageIndex, totalPages, side) {
  const [canvas, ctx] = notebook(side);
  const leftX = side === 'left' ? 115 : 95;

  write(ctx, 'les séances du mois', 167, base(1), galinoyFont(44), { color: RED });
  if (totalPages > 1) {
    write(ctx, `${pageIndex + 1}/${totalPages}`, W - 56, base(1), typed(24, 700), {
      color: 'rgba(27,25,23,0.55)',
      align: 'right',
    });
  }

  if (entries.length === 1) {
    drawFilmEntry(ctx, entries[0], {
      x: leftX,
      y: base(3.0),
      baseStart: 4,
      deg: -2.0 + seededJitter(pageIndex * 5.3 + 1) * 1.4,
      compact: false,
      seedIndex: pageIndex * 2 + 1,
    });
  } else {
    drawFilmEntry(ctx, entries[0], {
      x: leftX,
      y: base(2.1),
      baseStart: 3,
      deg: -2.4 + seededJitter(pageIndex * 5.3 + 1) * 1.2,
      compact: true,
      seedIndex: pageIndex * 2 + 1,
    });
    drawFilmEntry(ctx, entries[1], {
      x: leftX + 12,
      y: base(9.2),
      baseStart: 10,
      deg: 2.0 + seededJitter(pageIndex * 5.3 + 2) * 1.2,
      compact: true,
      seedIndex: pageIndex * 2 + 2,
    });
  }

  return canvas;
}

/* ─── ORCHESTRATION ───────────────────────────────────────────────────────── */

export async function renderRecapCarousel(data) {
  await Promise.all([
    serif(80),
    sans(30, 400),
    sans(30, 600),
    hand(52),
    typed(30),
    typed(30, 700),
    galinoyFont(44),
    galinoyFont(46),
  ].map((font) => document.fonts.load(font))).catch(() => {});

  const { stats = {}, filmsWithImg = [] } = data;
  const genreSource = stats.genreDistribution || stats.genres || {};
  const genreCount = Object.keys(genreSource).length;
  const totalFilms = stats.totalFilms ?? stats.sessionCount ?? filmsWithImg.length ?? 0;
  const ratedCount = stats.ratedSessionCount ?? stats.ratedCount ?? 0;

  const builders = [
    (side) => coverPage(data, side),
  ];

  if (totalFilms >= 1 || ratedCount >= 2) {
    builders.push((side) => statsPage(data, side));
  }

  const filmChunks = [];
  for (let i = 0; i < filmsWithImg.length; i += 2) {
    filmChunks.push(filmsWithImg.slice(i, i + 2));
  }
  filmChunks.forEach((chunk, idx) => {
    builders.push((side) => filmEntriesPage(chunk, idx, filmChunks.length, side));
  });

  if (genreCount >= 3) builders.push((side) => genresPage(data, side));
  if (stats.bestMovie && stats.worstMovie && stats.bestMovie !== stats.worstMovie) {
    builders.push((side) => topFlopPage(data, side));
  }
  builders.push((side) => profileActionPage(data, side));

  return builders.map((build, i) => build(i % 2 ? 'right' : 'left'));
}