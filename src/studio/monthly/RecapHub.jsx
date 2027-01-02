import { useEffect, useMemo, useRef, useState } from 'react';
import { parseCinemaDate, summarizeSessions } from '../../statsEngine';
import { loadImage, loadPoster } from '../seance/storyBillet';
import { renderRecapCarousel } from './recapCanvas';
import '../../StudioHome.css';
import '../seance/SeanceStoryTool.css';
import '../reviews/ReviewsHub.css';

const MONTH_NAMES = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];
const TOOLS = [['chiffres', 'Chiffres'], ['touches', 'Touches'], ['visuels', 'Visuels']];
const HERO_TYPES = [['hours', 'Heures'], ['films', 'Séances'], ['vo', '% VO']];

function computeMonthlyRecap(history = [], ratingScale = 5) {
  const byMonth = {};
  history.forEach((film) => {
    const date = parseCinemaDate(film?.date);
    if (!date) return;
    const key = `${date.year}-${String(date.month).padStart(2, '0')}`;
    (byMonth[key] ||= []).push(film);
  });

  const result = {};
  for (const [key, films] of Object.entries(byMonth)) {
    if (!films.length) continue;
    const summary = summarizeSessions(films, ratingScale);
    const rated = summary.sessions.filter((f) => f.rating !== null);
    const sorted = [...rated].sort((a, b) => a.rating - b.rating);
    result[key] = {
      films,
      totalFilms: summary.sessionCount,
      uniqueFilmCount: summary.uniqueFilmCount,
      rewatchSessionCount: summary.rewatchSessionCount,
      averageRating: summary.averageRating,
      ratedSessionCount: summary.ratedSessionCount,
      highStarCount: rated.filter((f) => f.rating >= f.ratingScale * 0.8).length,
      totalDuration: summary.totalMinutes,
      averageDuration: summary.averageDurationMinutes,
      voPercentage: summary.voPercent,
      capucinesCount: summary.capucineCount,
      genreDistribution: Object.fromEntries(summary.genreCounts.map(({ name, count }) => [name, count])),
      languageDistribution: Object.fromEntries(summary.languageDistribution.map(({ name, count }) => [name, count])),
      bestMovie: sorted.at(-1)?.source || null,
      worstMovie: sorted[0]?.source || null,
    };
  }
  return result;
}

export default function RecapHub({ historyData = [], ratingScale = 5 }) {
  const monthly = useMemo(() => computeMonthlyRecap(historyData, ratingScale), [historyData, ratingScale]);
  const months = useMemo(() => Object.keys(monthly).sort((a, b) => b.localeCompare(a)), [monthly]);
  const [selectedMonth, setSelectedMonth] = useState(months[0] || '');
  const activeKey = monthly[selectedMonth] ? selectedMonth : months[0] || '';
  const stats = monthly[activeKey];

  const [tool, setTool] = useState('chiffres');
  const [page, setPage] = useState(0);
  const [heroType, setHeroType] = useState('hours');
  const [heroNote, setHeroNote] = useState('');
  const [debateQuestion, setDebateQuestion] = useState('');
  const [bonusImage, setBonusImage] = useState({ img: null, caption: '' });
  const [posterMap, setPosterMap] = useState({});
  const [output, setOutput] = useState(null);
  const [error, setError] = useState('');

  const stripRef = useRef(null);
  const thumbRefs = useRef([]);

  // Chargement des affiches du mois via loadPoster (blob / proxy anti-taint)
  useEffect(() => {
    if (!stats) return undefined;
    let cancelled = false;
    (async () => {
      const urls = [...new Set(stats.films.map((f) => f.affiche).filter(Boolean))];
      const entries = await Promise.all(urls.map(async (url) => [url, await loadPoster(url)]));
      if (!cancelled) setPosterMap(Object.fromEntries(entries));
    })();
    return () => { cancelled = true; };
  }, [stats]);

  // Rendu du carrousel en amont pour garder le partage lié au geste utilisateur (iOS)
  useEffect(() => {
    if (!stats || !activeKey) return undefined;
    let cancelled = false;
    setOutput((cur) => cur && { ...cur, stale: true });
    const timer = setTimeout(async () => {
      try {
        const [year, mStr] = activeKey.split('-');
        const mIdx = parseInt(mStr, 10) - 1;
        const monthLabel = `${MONTH_NAMES[mIdx]} ${year}`;
        const nextDate = new Date(parseInt(year, 10), mIdx + 1, 1);
        const nextMonthLabel = `${MONTH_NAMES[nextDate.getMonth()]} ${nextDate.getFullYear()}`;

        const filmsWithImg = stats.films.map((film) => ({
          film,
          img: film.affiche ? posterMap[film.affiche] || null : null,
        }));

        const canvases = await renderRecapCarousel({
          monthLabel,
          nextMonthLabel,
          stats,
          scale: ratingScale,
          heroType,
          heroNote: heroNote.trim(),
          debateQuestion: debateQuestion.trim(),
          bonusImage,
          filmsWithImg,
          bestImg: stats.bestMovie?.affiche ? posterMap[stats.bestMovie.affiche] || null : null,
          worstImg: stats.worstMovie?.affiche ? posterMap[stats.worstMovie.affiche] || null : null,
        });

        const blobs = await Promise.all(canvases.map((c) => new Promise((resolve, reject) => {
          c.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('export'))), 'image/png');
        })));
        if (cancelled) return;
        setError('');
        setOutput({
          files: blobs.map((blob, i) => new File([blob], `recap_${activeKey}_${i + 1}.png`, { type: 'image/png' })),
          urls: blobs.map((blob) => URL.createObjectURL(blob)),
        });
      } catch {
        if (!cancelled) setError('Le carrousel n’a pas pu être généré.');
      }
    }, 280);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [activeKey, stats, ratingScale, heroType, heroNote, debateQuestion, bonusImage, posterMap]);

  const urls = output?.urls;
  useEffect(() => () => urls?.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  const ready = output && !output.stale;
  const current = output ? Math.min(page, output.urls.length - 1) : 0;

  useEffect(() => {
    thumbRefs.current[current]?.scrollIntoView({
      behavior: 'smooth',
      inline: 'nearest',
      block: 'nearest',
    });
  }, [current, urls?.length]);

  const pickBonus = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = await loadImage(url);
    URL.revokeObjectURL(url);
    if (img) setBonusImage((prev) => ({ ...prev, img }));
    else setError('Image illisible. Essaie un JPG ou un PNG.');
  };

  const share = async () => {
    const download = () => output.files.forEach((file, i) => {
      Object.assign(document.createElement('a'), { href: output.urls[i], download: file.name }).click();
    });
    if (!navigator.canShare?.({ files: output.files })) { download(); return; }
    try {
      await navigator.share({ files: output.files });
    } catch (e) {
      if (e.name !== 'AbortError') download();
    }
  };

  if (!stats) {
    return <div className="seance"><p>Ajoute quelques séances pour générer ton premier récap mensuel.</p></div>;
  }

  return (
    <div className="seance">
      <select
        className="avis-select"
        aria-label="Choisir le mois"
        value={activeKey}
        onChange={(e) => { setSelectedMonth(e.target.value); setPage(0); }}
      >
        {months.map((key) => {
          const [y, m] = key.split('-');
          return (
            <option key={key} value={key}>
              {`${MONTH_NAMES[parseInt(m, 10) - 1]} ${y} (${monthly[key].totalFilms} séances)`}
            </option>
          );
        })}
      </select>

      <div className="avis-print" aria-busy={!ready}>
        {output && <img src={output.urls[current]} alt={`Page ${current + 1} du récap`} />}
      </div>

      <div
        ref={stripRef}
        className="avis-strip avis-strip--scroll"
        role="group"
        aria-label="Aperçu des pages"
      >
        {output?.urls.map((url, i) => (
          <button
            key={`${activeKey}-${i}`}
            ref={(el) => { thumbRefs.current[i] = el; }}
            type="button"
            aria-label={`Page ${i + 1}`}
            aria-current={current === i}
            onClick={() => setPage(i)}
          >
            <img src={url} alt="" />
          </button>
        ))}
      </div>

      <div className="seance-tools" role="tablist">
        {TOOLS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tool === id} onClick={() => setTool(id)}>{label}</button>
        ))}
      </div>

      <div className="seance-panel" role="tabpanel">
        {tool === 'chiffres' && (
          <div className="seance-chips">
            {HERO_TYPES.map(([id, label]) => (
              <button key={id} type="button" className="seance-chip" aria-pressed={heroType === id} onClick={() => setHeroType(id)}>
                {label}
              </button>
            ))}
          </div>
        )}
        {tool === 'touches' && (
          <>
            <label>
              Mot du mois (page 1)
              <input type="text" maxLength={68} placeholder="Laisse vide pour la phrase auto" value={heroNote} onChange={(e) => setHeroNote(e.target.value)} />
            </label>
            <label>
              Question débat (dernière page)
              <input type="text" maxLength={90} placeholder="Quel film du mois tu aurais noté autrement ?" value={debateQuestion} onChange={(e) => setDebateQuestion(e.target.value)} />
            </label>
          </>
        )}
        {tool === 'visuels' && (
          <>
            <label>
              Photo bonus (Polaroid dernière page)
              <input type="file" accept="image/*" onChange={pickBonus} />
            </label>
            {bonusImage.img && (
              <>
                <input type="text" maxLength={24} placeholder="Légende du Polaroid" value={bonusImage.caption} onChange={(e) => setBonusImage((b) => ({ ...b, caption: e.target.value }))} />
                <button type="button" onClick={() => setBonusImage({ img: null, caption: '' })}>Retirer la photo</button>
              </>
            )}
          </>
        )}
      </div>

      {error && <p role="alert" className="seance-error">{error}</p>}
      <button type="button" className="atelier-primary" disabled={!ready} onClick={share}>
        {ready ? `Tirer le récap (${output.urls.length} pages)` : 'Développement…'}
      </button>
    </div>
  );
}