import { useEffect, useMemo, useState } from 'react';
import { SmartPoster } from './SmartPoster';
import { getMissingPosterFromTMDB } from '../api';

const INK = '#221b16';
const PAPER = '#efe7d8';
const MUTED = '#5d5246';
const LINE = '#8a7c68';
const RED = '#b5382a';
const SHADOW_FOLDED = '0 12px 22px rgba(0,0,0,.32)';
const SHADOW_OPEN = '0 4px 10px rgba(0,0,0,.14)';
const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const PLURAL_TIME = { Matin: 'matins', 'Après-midi': 'après-midis', Soirée: 'soirées' };
const DAY_TIME = { Matin: 'matin', 'Après-midi': 'après-midi', Soirée: 'soir' };

const bucketOf = (heure) => {
  const match = /^(\d{1,2})[:h]/.exec(String(heure || '').trim());
  if (!match) return null;
  const hour = Number(match[1]);
  return hour < 12 ? 'Matin' : hour < 18 ? 'Après-midi' : hour < 22 ? 'Soirée' : 'Nuit';
};

/* Une habitude n'est retenue que si elle est répétée, assez fréquente et sans ex æquo. */
const solid = (rows, total, minShare) => {
  const [first, second] = [...rows].sort((a, b) => b.count - a.count);
  if (!first || first.count < 3 || first.count / total < minShare) return null;
  return second?.count === first.count ? null : first.name;
};

const tally = (values) => {
  const map = new Map();
  values.filter((v) => v !== null && v !== undefined).forEach((v) => map.set(v, (map.get(v) || 0) + 1));
  return [...map].map(([name, count]) => ({ name, count }));
};

const buildProfile = (summary) => {
  const sessions = summary.sessions;
  const days = sessions.map((s) => s.date?.weekday ?? null).filter((v) => v !== null);
  const times = sessions.map((s) => bucketOf(s.heure)).filter(Boolean);
  const day = solid(tally(days), days.length, 0.25);
  const time = solid(tally(times), times.length, 0.4);
  const genre = solid(summary.genreCounts, sessions.length, 0.2);
  const seat = solid(summary.seatCounts, summary.seatCount, 0.15);
  const room = solid(summary.roomCounts, summary.roomCount, 0.25);
  const letters = summary.seatCounts.flatMap(({ name, count }) => {
    const match = /^([A-Z])[-\s]?\d{1,2}$/i.exec(name);
    return match ? Array(count).fill(match[1].toUpperCase()) : [];
  });
  const row = solid(tally(letters), letters.length, 0.25);
  const duration = summary.durationCount >= 3 ? summary.averageDurationMinutes : null;
  // Le duo jour + moment doit lui-même être répété.
  const duo = day !== null && time
    && sessions.filter((s) => s.date?.weekday === day && bucketOf(s.heure) === time).length >= 3;

  let headline = 'Ton histoire s’écrit encore';
  if (duo) headline = time === 'Nuit' ? `Les nuits du ${DAYS[day]} t’appartiennent` : `Les ${DAYS[day]}s ${DAY_TIME[time]} t’appartiennent`;
  else if (day !== null) headline = `Les ${DAYS[day]}s t’appartiennent`;
  else if (time) headline = time === 'Nuit' ? 'La nuit t’appartient' : `Les ${PLURAL_TIME[time]} t’appartiennent`;
  else if (genre) headline = `${genre}, ton refuge`;

  const nickname = row ? `Fidèle au rang ${row}` : genre ? `Fidèle au genre ${genre.toLowerCase()}` : null;
  return { day, time, genre, seat, room, duration, headline, nickname };
};

const pickFilm = (summary, { day, genre }) => {
  const byKey = new Map(summary.uniqueFilms.map((f) => [f.key, f]));
  const recent = [...summary.sessions].sort((a, b) => (b.date?.iso || '').localeCompare(a.date?.iso || ''));
  const tests = [
    (s) => s.date?.weekday === day && s.genres.includes(genre),
    (s) => s.genres.includes(genre),
    (s) => s.date?.weekday === day,
    () => true,
  ];
  for (const test of tests) {
    const found = recent.find((s) => test(s) && byKey.get(s.movieKey)?.poster);
    if (found) return byKey.get(found.movieKey);
  }
  return summary.uniqueFilms[0] || null;
};

const formatDuration = (mins) => `${Math.floor(mins / 60)}h${String(Math.round(mins % 60)).padStart(2, '0')}`;

const parseSeat = (seat) => {
  const match = /^([A-Z])[-\s]?(\d{1,2})$/i.exec(seat || '');
  if (!match) return null;
  const row = match[1].toUpperCase().charCodeAt(0) - 65;
  const num = Number(match[2]);
  if (num < 1 || num > 30) return null;
  // Plan condensé : 12 places figurent une rangée d'environ 20 (la place 10 devient la 6e, au centre).
  const col = Math.max(1, Math.round((num * 12) / Math.max(20, num)));
  return { row, num: col - 1, rows: Math.max(8, row + 1), cols: 12 };
};

/* ── Export : la feuille est redessinée sur un canvas (sans dépendance). ── */
const loadImage = (url) => new Promise((resolve) => {
  if (!url) return resolve(null);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = url.includes('image.tmdb.org') ? `${url}?export` : url;
});

const wrap = (ctx, text, width) => text.split(' ').reduce((lines, word) => {
  const next = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
  if (lines.length && ctx.measureText(next).width <= width) lines[lines.length - 1] = next;
  else lines.push(word);
  return lines;
}, []);

const ticketCanvas = (img, title, w, h) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#6b4a3a';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, 30);
  ctx.arcTo(0, 0, 30, 0, 30);
  ctx.arcTo(w, 0, w, 30, 30);
  ctx.lineTo(w, h);
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (img) {
    const scale = Math.max(w / img.width, h / img.height);
    ctx.drawImage(img, (w - img.width * scale) / 2, (h - img.height * scale) / 2, img.width * scale, img.height * scale);
  } else {
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = '28px Outfit, sans-serif';
    wrap(ctx, title || '', w - 40).forEach((line, i) => ctx.fillText(line, w / 2, h / 2 + i * 34));
  }
  ctx.restore();
  // Découpe : deux quarts de cercle et crénelage.
  ctx.globalCompositeOperation = 'destination-out';
  [0, w].forEach((x) => { ctx.beginPath(); ctx.arc(x, h, 34, 0, Math.PI * 2); ctx.fill(); });
  for (let x = 46; x < w - 56; x += 25) ctx.fillRect(x, h - 9, 14, 9);
  return canvas;
};

const renderSheet = async ({ profile, film, rows, seatPlan }) => {
  await Promise.all([document.fonts.load('italic 80px galinoy'), document.fonts.load('32px Outfit')]).catch(() => {});
  let url = film?.poster?.startsWith('http') ? film.poster : null;
  if (!url && film?.title) url = await getMissingPosterFromTMDB(film.title).catch(() => null);
  const img = await loadImage(url);

  const W = 1080;
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: 2600 });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, 2600);
  let y = 80;
  const text = (value, x, top, font, color = INK, align = 'left') => {
    ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(value, x, top);
  };
  const dashed = () => {
    ctx.strokeStyle = LINE; ctx.lineWidth = 3; ctx.setLineDash([14, 12]);
    ctx.beginPath(); ctx.moveTo(70, y); ctx.lineTo(W - 70, y); ctx.stroke(); ctx.setLineDash([]);
  };

  ctx.font = 'italic 108px galinoy, serif';
  wrap(ctx, profile.headline, W - 140).forEach((line) => { y += 100; text(line, 70, y, 'italic 108px galinoy, serif'); });
  y += 70;
  ctx.save();
  ctx.translate(W / 2, y + 390);
  ctx.rotate((1.4 * Math.PI) / 180);
  ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 24;
  ctx.drawImage(ticketCanvas(img, film?.title, 520, 780), -260, -390);
  ctx.restore();
  y += 860;
  if (profile.nickname) { text(profile.nickname, W / 2, y, '600 40px Outfit, sans-serif', '#a32f22', 'center'); y += 40; }

  const drawRow = ([label, value]) => {
    y += 76;
    text(label, 70, y, '30px Outfit, sans-serif', MUTED);
    ctx.font = '600 38px Outfit, sans-serif';
    text(wrap(ctx, String(value), 620)[0], W - 70, y, ctx.font, INK, 'right');
    y += 26; dashed();
  };
  rows.first.forEach(drawRow);
  y += 70; dashed();

  if (profile.day !== null) {
    y += 90;
    WEEK.forEach((d, i) => {
      const x = 130 + i * (820 / 6);
      ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2);
      ctx.strokeStyle = LINE; ctx.stroke();
      if (d === profile.day) { ctx.fillStyle = INK; ctx.fill(); }
      text(DAYS[d].slice(0, 3), x, y + 76, '28px Outfit, sans-serif', INK, 'center');
    });
    y += 110;
  }
  if (seatPlan) {
    y += 50;
    ctx.fillStyle = INK; ctx.fillRect(230, y, 620, 8);
    text('écran', W / 2, y + 46, '28px Outfit, sans-serif', INK, 'center');
    y += 80;
    const step = 940 / seatPlan.cols;
    for (let r = 0; r < seatPlan.rows; r += 1) {
      for (let c = 0; c < seatPlan.cols; c += 1) {
        ctx.fillStyle = r === seatPlan.row && c === seatPlan.num ? RED : '#cdbfa8';
        ctx.fillRect(70 + c * step + 4, y, step - 8, 26);
      }
      y += 42;
    }
  }
  rows.second.forEach(drawRow);
  y += 130;
  text(profile.day !== null ? `À ${DAYS[profile.day]}.` : 'À la prochaine séance.', W / 2, y, 'italic 64px galinoy, serif', INK, 'center');

  const out = Object.assign(document.createElement('canvas'), { width: W, height: Math.min(2600, y + 90) });
  out.getContext('2d').drawImage(canvas, 0, 0);
  return new Promise((resolve, reject) => out.toBlob((b) => (b ? resolve(b) : reject(new Error('export'))), 'image/png'));
};

function Row({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-dashed py-3" style={{ borderColor: LINE }}>
      <span className="font-outfit text-[13px]" style={{ color: MUTED }}>{label}</span>
      <span className="font-outfit text-[15px] font-semibold text-right">{value}</span>
    </div>
  );
}

export function ProfilCine({ summary, userName, onSelectFilm }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');

  const profile = useMemo(() => buildProfile(summary), [summary]);
  const film = useMemo(() => pickFilm(summary, profile), [summary, profile]);
  const seatPlan = parseSeat(profile.seat);
  const seatLabel = profile.seat === 'Libre' ? 'Placement libre' : profile.seat;
  const roomLabel = profile.room && (/^salle\b/i.test(profile.room) ? profile.room : `Salle ${profile.room}`);
  const keep = (list) => list.filter(([, value]) => value);
  const rows = {
    first: keep([['Dans le rôle principal', userName || 'Toi'], ['Décor', roomLabel], ['Genre', profile.genre]]),
    second: keep([['Ton fauteuil', seatLabel], ['La séance', profile.time && `En ${profile.time.toLowerCase()}`], ['La durée', profile.duration && formatDuration(profile.duration)]]),
  };
  const signature = JSON.stringify([profile, film?.key, film?.poster, rows]);

  /* L'image est préparée dès le dépliage : le partage reste lié au toucher (iOS). */
  useEffect(() => {
    setFile(null);
    setError('');
    if (!open) return undefined;
    let cancelled = false;
    renderSheet({ profile, film, rows, seatPlan })
      .then((blob) => { if (!cancelled) setFile(new File([blob], 'mon-profil-cine.png', { type: 'image/png' })); })
      .catch(() => { if (!cancelled) setError('L’image n’a pas pu être créée. Replie puis déplie la feuille.'); });
    return () => { cancelled = true; };
  }, [open, signature]); // eslint-disable-line react-hooks/exhaustive-deps

  const download = () => {
    const url = URL.createObjectURL(file);
    Object.assign(document.createElement('a'), { href: url, download: file.name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const share = async () => {
    if (!navigator.canShare?.({ files: [file] })) return download();
    try {
      await navigator.share({ files: [file] });
    } catch (e) {
      if (e.name !== 'AbortError') download();
    }
  };

  return (
    <section className="max-w-[560px] mx-auto mt-14 pt-8 pb-8 border-t" style={{ borderColor: 'color-mix(in srgb, var(--theme-border) 55%, transparent)' }}>
      <style>{`
        @keyframes sheet-unfold { from { transform: perspective(1200px) rotateX(-85deg); opacity: 0; } to { transform: none; opacity: 1; } }
        .sheet-unfold { transform-origin: top; animation: sheet-unfold 600ms cubic-bezier(.2,.72,.18,1); }
        @media (prefers-reduced-motion: reduce) { .sheet-unfold { animation: none; } }
      `}</style>
      <h2 className="font-outfit text-[14px] font-semibold">Mon profil ciné</h2>

      {/* Recto : toucher la feuille la déplie (le volet ci-dessous est le bouton accessible). */}
      <div
        onClick={() => setOpen(true)}
        className="relative z-[2] mt-4 px-5 pt-6 pb-3 rounded-t-md rounded-b-sm transition-shadow duration-500"
        style={{ background: PAPER, color: INK, boxShadow: open ? SHADOW_OPEN : SHADOW_FOLDED }}
      >
        <h3 className="font-galinoy italic text-[clamp(25px,8vw,35px)] leading-[.95]">{profile.headline}</h3>
        {film && (
          <div className="flex justify-center mt-5">
            <button type="button" onClick={(e) => { e.stopPropagation(); onSelectFilm?.(film.latestRatedSession || film.latestSession); }} aria-label={`Ouvrir la fiche de ${film.title}`} className="w-[58%] max-w-[210px]" style={{ aspectRatio: '2 / 3' }}>
              <SmartPoster afficheInitiale={film.poster} titre={film.title} className="w-full h-full" />
            </button>
          </div>
        )}
        {profile.nickname && <p className="font-outfit text-[14px] font-semibold text-center mt-4" style={{ color: '#a32f22' }}>{profile.nickname}</p>}
        <div className="mt-4">{rows.first.map(([label, value]) => <Row key={label} label={label} value={value} />)}</div>
      </div>

      {/* Second volet plié : il dépasse, légèrement de travers. */}
      {!open && (
        <button
          type="button"
          aria-expanded="false"
          onClick={() => setOpen(true)}
          className="relative block h-[54px] -mt-2.5 mb-4 ml-0.5 mr-1.5 w-[calc(100%-8px)] rounded-b-md pb-2.5 font-outfit text-[12px] font-semibold flex items-end justify-center"
          style={{ background: '#d8ccb4', color: '#3d342a', transform: 'rotate(2.4deg)', transformOrigin: 'left top', boxShadow: SHADOW_FOLDED }}
        >
          Touche pour déplier
        </button>
      )}

      {open && (
        <div id="profil-suite" className="sheet-unfold relative px-5 pb-6 rounded-b-md" style={{ background: `linear-gradient(#cbbda0, ${PAPER} 28px)`, color: INK, boxShadow: SHADOW_OPEN }}>
          <div className="border-t-2 border-dashed -mx-5 mb-5" style={{ borderColor: LINE }} />
          {profile.day !== null && (
            <div className="flex justify-between mb-6" role="img" aria-label={`Ton jour : ${DAYS[profile.day]}`}>
              {WEEK.map((d) => (
                <div key={d} className="flex flex-col items-center gap-1.5 font-outfit text-[11px]">
                  <span className="w-[30px] h-[30px] rounded-full border" style={{ borderColor: LINE, background: d === profile.day ? INK : 'transparent' }} />
                  {DAYS[d].slice(0, 3)}
                </div>
              ))}
            </div>
          )}
          {seatPlan && (
            <div role="img" aria-label={`Plan schématique, fauteuil ${profile.seat}`} className="mb-3">
              <div className="h-1 w-2/3 mx-auto" style={{ background: INK }} />
              <p className="font-outfit text-[11px] text-center mt-1 mb-3">écran</p>
              <div className="grid gap-[4px]" style={{ gridTemplateColumns: `repeat(${seatPlan.cols}, minmax(0, 1fr))` }}>
                {Array.from({ length: seatPlan.rows * seatPlan.cols }, (_, i) => (
                  <span key={i} className="h-3 rounded-t-[4px]" style={{ background: i === seatPlan.row * seatPlan.cols + seatPlan.num ? RED : '#cdbfa8' }} />
                ))}
              </div>
            </div>
          )}
          {rows.second.map(([label, value]) => <Row key={label} label={label} value={value} />)}
          <p className="font-galinoy italic text-[28px] text-center mt-5">{profile.day !== null ? `À ${DAYS[profile.day]}.` : 'À la prochaine séance.'}</p>
        </div>
      )}

      {open && (
        <div className="flex gap-3 mt-5">
          <button type="button" aria-expanded="true" aria-controls="profil-suite" onClick={() => setOpen(false)} className="flex-1 min-h-11 rounded-full border border-current font-outfit text-[13px] font-semibold">
            Replier
          </button>
          <button type="button" onClick={share} disabled={!file} className="flex-1 min-h-11 rounded-full font-outfit text-[13px] font-semibold disabled:opacity-50" style={{ background: 'var(--theme-accent)', color: 'var(--theme-bg)' }}>
            {file ? 'Exporter' : 'Préparation…'}
          </button>
        </div>
      )}
      {error && <p role="alert" className="font-outfit text-[12px] mt-2">{error}</p>}
    </section>
  );
}