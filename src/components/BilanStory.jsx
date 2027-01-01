import { SmartPoster } from './SmartPoster';
import { ProfilCine } from './ProfilCine';

const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const RULE = 'color-mix(in srgb, var(--theme-border) 55%, transparent)';
const ACCENT = 'var(--theme-accent)';
const FAN = [[-12, 20], [-6, 6], [0, 0], [6, 6], [12, 20]];

const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
const duration = (m) => `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, '0')}`;
const longDate = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const shortDate = (iso) => iso.split('-').reverse().join('/').replace(/\/20(\d\d)$/, '/$1');

function Poster({ film, onSelect, width, style }) {
  if (!film) return null;
  return (
    <button type="button" onClick={() => onSelect?.(film.latestRatedSession || film.latestSession)} aria-label={`Ouvrir la fiche de ${film.title}`} className="block flex-shrink-0" style={{ width, ...style }}>
      <div className="aspect-[2/3] w-full overflow-hidden bg-[var(--theme-surface)]">
        <SmartPoster afficheInitiale={film.poster} titre={film.title} objectFit="contain" className="w-full h-full object-contain" />
      </div>
    </button>
  );
}

function Chapter({ kicker, title, intro, children }) {
  return (
    <section className="border-t py-8 space-y-5" style={{ borderColor: RULE }}>
      <div>
        <p className="font-outfit text-[12px]" style={{ color: ACCENT }}>{kicker}</p>
        <h2 className="font-galinoy italic text-[36px] leading-none mt-1">{title}</h2>
        {intro && <p className="font-outfit text-[13px] leading-relaxed opacity-60 mt-2">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

const Say = ({ children }) => <p className="font-outfit text-[15px] leading-relaxed">{children}</p>;
const Figure = ({ children }) => <p className="font-galinoy italic text-[52px] leading-none" style={{ color: ACCENT }}>{children}</p>;

const Sprockets = () => (
  <div aria-hidden="true" className="h-2" style={{ background: 'repeating-linear-gradient(90deg, transparent 0 6px, var(--theme-bg) 6px 13px, transparent 13px 19px)' }} />
);

function FilmStrip({ film, dates }) {
  return (
    <div className="-mx-5 overflow-x-auto scrollbar-hide">
      <div className="min-w-full w-max py-2" style={{ background: 'var(--theme-text)', color: 'var(--theme-bg)' }}>
        <Sprockets />
        <ol className="flex gap-1.5 px-1.5 py-2">
          {dates.map((iso, i) => (
            <li key={`${iso}-${i}`} className="w-[84px] flex-shrink-0 font-outfit text-center">
              <div className="overflow-hidden rounded-sm" style={{ aspectRatio: '3 / 4' }} aria-hidden="true">
                <SmartPoster afficheInitiale={film.poster} titre={film.title} objectFit="cover" className="w-full h-full object-cover" />
              </div>
              <p className="text-[10px] font-semibold mt-1.5">{shortDate(iso)}</p>
              <p className="text-[9px] opacity-60">{i === 0 ? '1re fois' : `${i + 1}e fois`}</p>
            </li>
          ))}
        </ol>
        <Sprockets />
      </div>
    </div>
  );
}

/* Portefeuille : le montant dépasse comme un billet de la poche */
function Wallet({ gain, ticket }) {
  const saved = gain >= 0;
  const count = saved ? Math.floor(gain / ticket) : Math.ceil(-gain / ticket);
  return (
    <div className="mx-auto max-w-[340px]">
      <div className="mx-5 rounded-t-xl border px-4 pt-5 pb-10 text-center -rotate-2" style={{ borderColor: ACCENT, background: 'color-mix(in srgb, var(--theme-accent) 14%, var(--theme-bg))' }}>
        <p className="font-galinoy italic text-[56px] leading-none">{Math.round(Math.abs(gain)).toLocaleString('fr-FR')} €</p>
        <p className="font-outfit text-[13px] mt-1">{saved ? 'économisés' : 'restent à amortir'}</p>
      </div>
      <div className="relative -mt-6 rounded-2xl rounded-tl-md px-5 pt-6 pb-7 shadow-lg" style={{ background: 'var(--theme-text)', color: 'var(--theme-bg)' }}>
        <div aria-hidden="true" className="absolute right-0 top-1/2 -translate-y-1/2 h-12 w-14 rounded-l-full flex items-center pl-3" style={{ background: ACCENT }}>
          <span className="block h-4 w-4 rounded-full" style={{ background: 'var(--theme-bg)' }} />
        </div>
        <p className="font-outfit text-[11px] opacity-60">Grâce à ton abonnement</p>
        <p className="font-outfit text-[15px] font-semibold leading-snug mt-2 pr-12">
          {saved
            ? `Comme si ${plural(count, 'séance')} t’avai${count > 1 ? 'ent été offertes' : 't été offerte'}.`
            : `Encore ${plural(count, 'séance')} pour le rentabiliser.`}
        </p>
      </div>
    </div>
  );
}

export function BilanStory({
  metric, allSessions, dashView, periodLabel, scale,
  introFilms, featuredFilms, hasFavorites,
  genreWithArticle, rendezVous, totalTime,
  userName, onSelectFilm, onCompare, onDetails,
}) {
  const { summary, timeline } = metric;
  const byKey = new Map(summary.uniqueFilms.map((film) => [film.key, film]));
  const title = dashView === 'all' ? 'Depuis le début' : periodLabel;

  /* Varie les affiches : un film déjà montré n'est repris qu'en dernier recours */
  const used = new Set([...introFilms, ...featuredFilms.slice(0, 3)].map((f) => f.key));
  const pick = (matches, count = 1) => {
    const keys = [...new Set([...timeline].reverse().filter((s) => matches(s.normalized)).map((s) => s.normalized.movieKey))];
    const films = keys.map((k) => byKey.get(k)).filter((f) => f?.poster);
    const chosen = [...films.filter((f) => !used.has(f.key)), ...films.filter((f) => used.has(f.key))].slice(0, count);
    chosen.forEach((f) => used.add(f.key));
    return chosen;
  };

  /* Retrouvailles : un film compte une fois, quel que soit son nombre de passages */
  const inPeriod = new Set(timeline.map((s) => `${s.normalized.movieKey}|${s.normalized.date?.iso}`));
  const end = timeline.reduce((max, s) => (s.normalized.date?.iso > max ? s.normalized.date.iso : max), '');
  const passes = new Map();
  allSessions.forEach((s) => {
    const { movieKey, date } = s.normalized;
    if (date && date.iso <= end && byKey.has(movieKey)) passes.set(movieKey, [...(passes.get(movieKey) || []), date.iso]);
  });
  const rewatched = [...passes]
    .filter(([key, dates]) => dates.slice(1).some((d) => inPeriod.has(`${key}|${d}`)))
    .sort((a, b) => b[1].length - a[1].length || b[1][b[1].length - 1].localeCompare(a[1][a[1].length - 1]));
  const [topKey, topDates] = rewatched[0] || [];
  const topFilm = byKey.get(topKey);
  if (topFilm) used.add(topKey);

  /* Décor */
  const genres = summary.genreCounts.slice(0, 3);
  const genrePosters = genres.map((g) => pick((s) => s.genres.includes(g.name))[0]);
  const voFilm = pick((s) => s.language === 'vo')[0];

  /* Grand moment */
  const months = new Map();
  timeline.forEach((s) => {
    const iso = s.normalized.date?.iso;
    if (iso) months.set(iso.slice(0, 7), (months.get(iso.slice(0, 7)) || 0) + 1);
  });
  const [bestMonth, bestCount] = [...months].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0] || [];
  const showMoment = dashView !== 'month' && bestCount > 1;
  const momentFilms = showMoment ? pick((s) => s.date?.iso.startsWith(bestMonth), 5) : [];
  const fan = FAN.slice(Math.floor((5 - momentFilms.length) / 2));

  /* Entracte */
  const longest = timeline.reduce((best, s) => ((s.normalized.durationMinutes || 0) > (best?.normalized.durationMinutes || 0) ? s : best), null);
  const shortest = timeline.reduce((best, s) => {
    const minutes = s.normalized.durationMinutes;
    return minutes > 0 && (!best || minutes < best.normalized.durationMinutes) ? s : best;
  }, null);
  const extremes = [['Le plus long voyage', longest], ['La parenthèse la plus courte', shortest]]
    .filter(([, session], i) => session?.normalized.durationMinutes > 0 && (i === 0 || session.normalized.movieKey !== longest.normalized.movieKey))
    .map(([label, session]) => ({ label, film: byKey.get(session.normalized.movieKey), minutes: session.normalized.durationMinutes }))
    .filter((item) => item.film);

  /* Générique */
  const lastSession = [...timeline].reverse().find((s) => s.normalized.date);
  const lastFilm = byKey.get(lastSession?.normalized.movieKey);
  const ticket = metric.sessionCount ? metric.totalStandardValue / metric.sessionCount : 0;
  const gain = metric.savings;
  const linkClass = 'min-h-11 font-outfit text-[13px] font-semibold underline underline-offset-4';

  return (
    <main className="max-w-[640px] mx-auto px-5 pb-20 pt-[calc(var(--header-page-offset,calc(var(--header-total-height,96px)-44px))+1.25rem)]">
      {/* Ouverture */}
      <div className="-mx-5 flex items-end justify-center">
        {introFilms.map((film, i) => (
          <Poster key={film.key} film={film} onSelect={onSelectFilm} width={i === 1 ? '54%' : '37%'} style={{ rotate: `${[-6, 0, 6][i]}deg`, zIndex: i === 1 ? 1 : 0, maxWidth: i === 1 ? 340 : 240, margin: i === 1 ? '0 -9%' : '0 0 18px' }} />
        ))}
      </div>
      <header className="pt-8 pb-7">
        <h1 className="font-galinoy italic text-[clamp(44px,12vw,68px)] leading-[.9]">{title}</h1>
        <p className="font-outfit text-[15px] leading-relaxed mt-4">
          {plural(metric.sessionCount, 'séance')}, {plural(metric.uniqueFilmCount, 'film')}{rewatched.length ? ', et quelques-uns que tu n’as pas voulu quitter.' : '.'}
        </p>
        <button type="button" onClick={onCompare} className={`${linkClass} mt-2`} style={{ color: ACCENT }}>Comparer deux périodes</button>
      </header>

      {featuredFilms.length > 0 && (
        <Chapter kicker="Les films qui restent" title={hasFavorites ? 'Ils ont laissé une trace' : 'Ceux que tu retiens'} intro={metric.avgNote == null ? null : `Ta note moyenne : ${metric.avgNote.toFixed(1).replace('.', ',')} sur ${scale}.`}>
          <div className="-mx-5 flex items-center justify-center gap-4">
            <Poster film={featuredFilms[0]} onSelect={onSelectFilm} width="60%" />
            <div className="w-[34%] space-y-4">
              {featuredFilms.slice(1, 3).map((film) => <Poster key={film.key} film={film} onSelect={onSelectFilm} width="100%" />)}
            </div>
          </div>
        </Chapter>
      )}

      {topFilm && (
        <Chapter kicker="Les retrouvailles" title="Celui que tu n’arrivais pas à quitter">
          <div className="flex items-center gap-4">
            <Poster film={topFilm} onSelect={onSelectFilm} width="46%" style={{ marginLeft: -20 }} />
            <Say>{topFilm.title}, vu {topDates.length} fois. La salle s’éteint, tu connais la suite, tu reviens quand même.</Say>
          </div>
          <FilmStrip film={topFilm} dates={topDates} />
          <p className="font-outfit text-[12px] opacity-60">{rewatched.length > 1 ? `${rewatched.length} films ont eu droit à au moins une seconde séance.` : 'Un seul film a eu droit à une seconde séance.'}</p>
          <div className="-mx-5 flex justify-center gap-3">
            {rewatched.slice(1, 5).map(([key]) => <Poster key={key} film={byKey.get(key)} onSelect={onSelectFilm} width="22%" />)}
          </div>
        </Chapter>
      )}

      {genres.length > 0 && (
        <Chapter kicker="Ton décor" title={`${genreWithArticle.charAt(0).toUpperCase()}${genreWithArticle.slice(1)}, ta maison`}>
          <div className="flex items-center gap-4">
            <Poster film={genrePosters[0]} onSelect={onSelectFilm} width="50%" style={{ marginLeft: -20 }} />
            <Say>{plural(genres[0].count, 'séance')}. Quand la lumière baisse, c’est souvent là que tu t’installes.</Say>
          </div>
          <div className="-mx-5 flex justify-center gap-5">
            {genres.slice(1).map((genre, i) => (
              <div key={genre.name} className="w-[44%]">
                <Poster film={genrePosters[i + 1]} onSelect={onSelectFilm} width="100%" />
                <p className="font-galinoy italic text-[22px] leading-none mt-3">{genre.name}</p>
                <p className="font-outfit text-[12px] opacity-60 mt-1">{plural(genre.count, 'séance')}</p>
              </div>
            ))}
          </div>
          {metric.voCount > 0 && (
            <div className="flex items-center gap-5 pt-3">
              <div className="flex-1 min-w-0 space-y-2">
                <Figure>{metric.voPct} %</Figure>
                <Say>des séances en VO : {metric.voCount} sur {metric.languageCount}.{voFilm ? ` ${voFilm.title} en fait partie.` : ''}</Say>
              </div>
              <Poster film={voFilm} onSelect={onSelectFilm} width="46%" style={{ marginRight: -20 }} />
            </div>
          )}
        </Chapter>
      )}

      {showMoment && (
        <Chapter kicker="Le grand moment" title={`${MONTHS[Number(bestMonth.slice(5)) - 1]} ${bestMonth.slice(0, 4)}`} intro={`${bestCount} séances en un mois, ton record${dashView === 'year' ? ' de l’année' : ''}.${bestCount >= 8 ? ' Tu as presque pris un abonnement au fauteuil.' : ''}`}>
          <div className="flex items-end justify-center pb-6">
            {momentFilms.map((film, i) => (
              <Poster key={film.key} film={film} onSelect={onSelectFilm} width="27%" style={{ rotate: `${fan[i][0]}deg`, translate: `0 ${fan[i][1]}px`, margin: '0 -4.5%' }} />
            ))}
          </div>
        </Chapter>
      )}

      <Chapter kicker="Entracte" title={`${totalTime.value} ${totalTime.unit} dans le noir`}>
        <Say>
          {rendezVous && `Ton rendez-vous : ${rendezVous}. `}
          {metric.avgDuration != null && `Tes films durent en moyenne ${duration(metric.avgDuration)}.`}
        </Say>
        {extremes.length > 0 && (
          <div className="-mx-5 flex items-start justify-center gap-3">
            {extremes.map(({ label, film, minutes }, i) => (
              <div key={label} className="w-[48%]">
                <Poster film={film} onSelect={onSelectFilm} width="100%" />
                <div className={i === 0 ? 'pl-5 pr-1' : 'pl-1 pr-5'}>
                  <p className="font-outfit text-[12px] opacity-60 mt-3">{label}</p>
                  <p className="font-galinoy italic text-[34px] leading-none mt-1.5" style={{ color: ACCENT }}>{duration(minutes)}</p>
                  <p className="font-outfit text-[13px] font-semibold leading-snug mt-1.5">{film.title}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Chapter>

      <ProfilCine key={periodLabel} summary={summary} userName={userName} scale={scale} dashView={dashView} periodLabel={periodLabel} onSelectFilm={onSelectFilm} />

      <Chapter kicker="Générique" title="La dernière image">
        {lastFilm && (
          <div className="flex flex-col items-center gap-4">
            <Poster film={lastFilm} onSelect={onSelectFilm} width="62%" />
            <p className="font-outfit text-[13px] opacity-60">Dernière séance, le {longDate(lastSession.normalized.date.iso)}.</p>
          </div>
        )}
        {ticket > 0 && <Wallet gain={gain} ticket={ticket} />}
        <button type="button" onClick={onDetails} className={linkClass} style={{ color: ACCENT }}>Ouvrir les données brutes</button>
      </Chapter>
    </main>
  );
}