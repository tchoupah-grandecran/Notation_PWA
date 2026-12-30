import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Sparkles, Users } from 'lucide-react';
import { compareWithFriend, syncActivity } from '../communityApi';
import { buildComparison, computeStats, formatScore, normalizeTitle } from '../communityStats';
import { EmptyState, FriendAvatar, Skeleton } from './communityUi';
import { BandView } from './BandView';
import { FilmDetailModal } from './FilmDetailModal';
import { affinity, MIN_COMMON, Poster, Seat, Section, TITLE } from './compareShared';

const PREVIEW = 8;
const LOVED = 0.8; // 4/5
const CLASH = 0.199; // 1 point sur 5
const ME = 'var(--theme-accent)';
const THEM = 'var(--theme-text)';
const RULE = 'border-[var(--theme-border)]';
const MUTED = 'font-outfit text-[12px] leading-relaxed text-[var(--theme-text-secondary)]';
const ACTION = { background: ME, color: 'var(--theme-action-ink)' };
const BUTTON = 'min-h-11 rounded-lg px-5 font-outfit text-[12px] font-semibold active:scale-[0.98] transition-transform';
const RHYTHM_IDS = ['durationCount', 'hours'];
const VERDICTS = [
  [0.75, 'Âmes sœurs de cinéma'],
  [0.55, 'Belle entente'],
  [0.35, 'Chacun son regard'],
  [0, 'Pôles opposés'],
];

function toModalFilm(film, { ratingScale, ratio, heart, isMine, historyData }) {
  const posters = film?.posters?.length ? film.posters : [film?.poster].filter(Boolean);
  const norm = normalizeTitle(film?.title);

  const myEntry = Array.isArray(historyData)
    ? historyData.find((h) => normalizeTitle(h?.titre) === norm)
    : null;

  if (myEntry) {
    return {
      ...myEntry,
      affiche: myEntry.affiche || posters[0] || null,
    };
  }

  const numericNote = typeof ratio === 'number' ? Math.round(ratio * ratingScale * 10) / 10 : '';
  const comment =
    film?.comment ??
    film?.commentaire ??
    film?.review ??
    film?.noteText ??
    '';
  const watchedDate =
    film?.watchedOn ??
    film?.date ??
    film?.watchedAt ??
    film?.lastWatched ??
    film?.seenOn ??
    '';

  return {
    titre: film?.title || 'Film sans titre',
    affiche: posters[0] || null,
    tmdbId: film?.tmdbId || null,
    note: numericNote !== '' ? String(numericNote) : '',
    coupDeCoeur: Boolean(heart),
    commentaire: comment,
    date: watchedDate,
    genre: film?.genre || '',
    _fromComparison: true,
    _isMine: isMine,
  };
}

/* ─── La salle ────────────────────────────────────────────────────── */
function Room({ score, friend, friendName, userName, userAvatar }) {
  const [gap, setGap] = useState(55);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setGap(score === null ? 30 : (1 - score) * 55));
    return () => cancelAnimationFrame(frame);
  }, [score]);

  return (
    <div role="img" aria-label={score === null ? `Toi et ${friendName} : affinité pas encore mesurée` : `Toi et ${friendName} : ${Math.round(score * 100)} % d’affinité`}>
      <svg viewBox="0 0 300 24" className="w-full" aria-hidden="true">
        <path d="M20 20 Q150 -4 280 20" fill="none" stroke={THEM} strokeOpacity=".2" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <div className={`flex justify-center pb-1 ${score === null ? 'pt-8' : 'pt-3'}`}>
        <Seat name={userName} label="Toi" url={userAvatar} color={ME} />
        <div className="shrink transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${gap}%` }} />
        <Seat name={friend?.displayName} label={friendName} url={friend?.avatarUrl} color={THEM} back={score === null} />
      </div>
    </div>
  );
}

/* ─── Briques ─────────────────────────────────────────────────────── */
function Versus({ title, rows }) {
  if (!rows.length) return null;
  return (
    <div>
      <h3 className="mb-1 font-outfit text-[14px] font-semibold">{title}</h3>
      <ul>
        {rows.map((row) => (
          <li key={row.id} className={`grid grid-cols-[64px_1fr_64px] items-center gap-2 border-t py-3 ${RULE}`}>
            <span className="font-outfit text-[14px] font-bold tabular-nums" style={{ color: ME }}>{row.fmtA}</span>
            <span className={`text-center ${MUTED}`}>{row.label}</span>
            <span className="text-right font-outfit text-[14px] font-bold tabular-nums">{row.fmtB}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Shelf({ title, films, ratingScale, historyData, onSelectFilm }) {
  if (!films?.length) return null;
  return (
    <div>
      <h3 className="mb-3 font-outfit text-[14px] font-semibold">{title}</h3>
      <div data-no-swipe className="scrollbar-hide -my-2 flex items-start gap-3 overflow-x-auto py-2">
        {films.map((film, i) => (
          <div key={`${normalizeTitle(film.title)}-${i}`} className="w-[28%] max-w-[130px] shrink-0">
            <Poster
              film={film}
              onSelect={(f) =>
                onSelectFilm?.(
                  toModalFilm(f, {
                    ratingScale,
                    ratio: f.ratio,
                    heart: false,
                    isMine: false,
                    historyData,
                  })
                )
              }
            />
            <p className="mt-2 line-clamp-2 font-outfit text-[11px] leading-tight">{film.title}</p>
            <p className="font-outfit text-[11px] font-bold">{formatScore(film.ratio, ratingScale)}/{ratingScale}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Le duo ──────────────────────────────────────────────────────── */
function Duo({ comparison, lend, score, friend, friendName, userName, userAvatar, ratingScale, historyData, onSelectFilm }) {
  const [showStats, setShowStats] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const { commonSorted, rows, genreRows } = comparison;
  const count = commonSorted.length;
  const loved = commonSorted
    .filter((f) => (f.mineHeart || f.mine >= LOVED) && (f.theirsHeart || f.theirs >= LOVED))
    .sort((a, b) => b.mine + b.theirs - (a.mine + a.theirs))
    .slice(0, 6);
  const top = commonSorted[0];
  const clash = top && Math.abs(top.mine - top.theirs) >= CLASH ? top : null;
  const verdict = score === null ? 'On apprend à se connaître' : VERDICTS.find(([min]) => score >= min)[1];
  const listed = showAll ? commonSorted : commonSorted.slice(0, PREVIEW);
  const note = (ratio) => formatScore(ratio, ratingScale);

  const openCommonFilm = (film) =>
    onSelectFilm?.(
      toModalFilm(film, {
        ratingScale,
        ratio: film.mine,
        heart: Boolean(film.mineHeart || film.theirsHeart),
        isMine: true,
        historyData,
      })
    );

  return (
    <div className="space-y-9">
      <header className="text-center">
        <Room score={score} friend={friend} friendName={friendName} userName={userName} userAvatar={userAvatar} />
        {score !== null && (
          <p className="mt-2 font-galinoy text-[52px] italic leading-none" style={{ color: ME }}>
            {Math.round(score * 100)} %
          </p>
        )}
        <h2 className={`mt-2 ${TITLE}`}>{verdict}</h2>
        <p className={`mt-2 ${MUTED}`}>
          {score === null
            ? `${count} film${count > 1 ? 's' : ''} en commun. Il en faut ${MIN_COMMON} pour mesurer votre affinité.`
            : `D’après vos notes sur ${count} films en commun.`}
        </p>
      </header>

      {loved.length > 0 && (
        <Section title="Vos coups de cœur">
          <div className="grid grid-cols-3 gap-3">
            {loved.map((film, i) => (
              <div key={`${normalizeTitle(film.title)}-${i}`} className="min-w-0">
                <Poster film={film} onSelect={openCommonFilm} />
                <p className="mt-2 line-clamp-2 font-outfit text-[11px] leading-tight">{film.title}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {clash && (
        <Section title="La scène de ménage">
          <div className="flex items-center gap-4">
            <Poster film={clash} className="w-[40%] max-w-[170px] shrink-0" onSelect={openCommonFilm} />
            <div className="min-w-0 flex-1">
              <p className="font-outfit text-[15px] font-semibold leading-snug">{clash.title}</p>
              {[['Toi', clash.mine, ME], [friendName, clash.theirs, THEM]].map(([who, ratio, color]) => (
                <p key={color} className={`mt-3 flex justify-between gap-2 border-t pt-3 font-outfit ${RULE}`} style={{ color }}>
                  <span className="truncate text-[13px]">{who}</span>
                  <span className="shrink-0 text-[18px] font-bold tabular-nums">{note(ratio)}/{ratingScale}</span>
                </p>
              ))}
            </div>
          </div>
        </Section>
      )}

      {(lend?.forMe?.length > 0 || lend?.forThem?.length > 0) && (
        <Section title="Les recommendations">
          <div className="space-y-6">
            <Shelf
              title={`${friendName} te conseille`}
              films={lend.forMe}
              ratingScale={ratingScale}
              historyData={historyData}
              onSelectFilm={onSelectFilm}
            />
            <Shelf
              title={`Tes recommendations pour ${friendName}`}
              films={lend.forThem}
              ratingScale={ratingScale}
              historyData={historyData}
              onSelectFilm={onSelectFilm}
            />
          </div>
        </Section>
      )}

      <div className={`border-y ${RULE}`}>
        <button
          type="button"
          aria-expanded={showStats}
          onClick={() => setShowStats((v) => !v)}
          className={`flex min-h-16 w-full items-center justify-between text-left ${TITLE}`}
        >
          Tous les chiffres
          <ChevronDown size={18} aria-hidden="true" className={showStats ? 'rotate-180' : ''} />
        </button>
      </div>

      {showStats && (
        <div className="space-y-8">
          <Versus title="Le face-à-face" rows={rows.filter((r) => !RHYTHM_IDS.includes(r.id) && r.id !== 'vo')} />
          <Versus title="Le programme" rows={[...genreRows, ...rows.filter((r) => r.id === 'vo')]} />
          <Versus title="Le rythme" rows={rows.filter((r) => RHYTHM_IDS.includes(r.id))} />
          {count > 0 && (
            <div>
              <h3 className="mb-1 font-outfit text-[14px] font-semibold">Vos films en commun</h3>
              <ul>
                {listed.map((film, i) => (
                  <li key={`${normalizeTitle(film.title)}-${i}`} className={`grid grid-cols-[48px_1fr_48px] items-center gap-3 border-t py-3 ${RULE}`}>
                    <span className="font-outfit text-[14px] font-bold tabular-nums" style={{ color: ME }} aria-label="Ta note">
                      {note(film.mine)}
                    </span>
                    <div className="flex min-w-0 flex-col items-center text-center">
                      <div className="h-[72px] w-12 shrink-0" style={{ width: 48, height: 72 }}>
                        <Poster film={film} className="h-full w-full" onSelect={openCommonFilm} />
                      </div>
                      <p className="mt-1.5 line-clamp-2 w-full font-outfit text-[12px] leading-snug">{film.title}</p>
                    </div>
                    <span className="text-right font-outfit text-[14px] font-bold tabular-nums" aria-label={`Note de ${friendName}`}>
                      {note(film.theirs)}
                    </span>
                  </li>
                ))}
              </ul>
              {count > PREVIEW && (
                <button type="button" onClick={() => setShowAll((v) => !v)} className={`${BUTTON} mx-auto block`} style={{ color: ME }}>
                  {showAll ? 'Réduire' : `Voir les ${count} films`}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ─── Vue principale ──────────────────────────────────────────────── */
export function CompareView({ friends, userName, userAvatar, historyData, ratingScale, onOpenShare }) {
  const [selected, setSelected] = useState(null);
  const [results, setResults] = useState({});
  const [modalFilm, setModalFilm] = useState(null);
  const requestedRef = useRef(new Set());

  useEffect(() => {
    const band = friends.length >= 2;
    const valid = selected === 'band' ? band : friends.some((f) => f.friendCode === selected);
    if (friends.length === 0) setSelected(null);
    else if (!valid) setSelected(band ? 'band' : friends[0].friendCode);
  }, [friends, selected]);

  const load = useCallback(async (code) => {
    setResults((c) => ({ ...c, [code]: { status: 'loading' } }));
    try {
      try {
        await syncActivity(historyData, ratingScale);
      } catch {
        /* la comparaison reste possible avec l'ancien instantané */
      }
      const seen = (historyData || []).map((film) => normalizeTitle(film?.titre).slice(0, 120)).filter(Boolean);
      const data = await compareWithFriend(code, seen);
      setResults((c) => ({ ...c, [code]: { status: 'ready', data } }));
    } catch (err) {
      console.error('Erreur comparaison :', err);
      setResults((c) => ({ ...c, [code]: { status: 'error', error: err.message || 'Impossible de charger la comparaison.' } }));
    }
  }, [historyData, ratingScale]);

  useEffect(() => {
    if (selected && selected !== 'band' && !requestedRef.current.has(selected)) {
      requestedRef.current.add(selected);
      void load(selected);
    }
  }, [selected, load]);

  const friend = friends.find((f) => f.friendCode === selected) || null;
  const friendName = friend?.displayName || 'Ton ami';
  const result = selected ? results[selected] : null;
  const mine = useMemo(() => computeStats(historyData, ratingScale).stats, [historyData, ratingScale]);
  const theirs = result?.status === 'ready' ? result.data.stats : null;
  const comparison = useMemo(() => {
    if (!theirs || mine.totalFilms === 0) return null;
    return buildComparison({ mine, theirs, common: result.data.common || [], ratingScale, friendName });
  }, [result, theirs, mine, ratingScale, friendName]);

  if (friends.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="Personne à comparer"
        text="Ajoute un ami pour comparer vos goûts, vos notes et vos films en commun."
        action={<button type="button" onClick={onOpenShare} className={`mt-6 ${BUTTON}`} style={ACTION}>Ajouter un ami</button>}
      />
    );
  }

  const renderBody = () => {
    if (selected === 'band') {
      return (
        <BandView
          friends={friends}
          userName={userName}
          userAvatar={userAvatar}
          historyData={historyData}
          ratingScale={ratingScale}
          onSelect={setSelected}
        />
      );
    }
    if (!result || result.status === 'loading') {
      return (
        <div role="status" className="space-y-4">
          <span className="sr-only">Chargement de la comparaison…</span>
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="mx-auto h-6 w-44 rounded-full" />
        </div>
      );
    }
    if (result.status === 'error') {
      return (
        <div className="text-center" role="alert">
          <p className="mb-4 font-outfit text-[13px] text-red-500">{result.error}</p>
          <button type="button" onClick={() => void load(selected)} className={BUTTON} style={ACTION}>Réessayer</button>
        </div>
      );
    }
    if (mine.totalFilms === 0) {
      return <EmptyState icon={Sparkles} title="Ton journal est vide" text="Note quelques séances, puis reviens comparer vos goûts." />;
    }
    if (!comparison) {
      return <EmptyState icon={Sparkles} title="Stats pas encore partagées" text={`Les statistiques de ${friendName} apparaîtront après sa prochaine visite de l’onglet Amis.`} />;
    }
    return (
      <Duo
        key={selected}
        comparison={comparison}
        lend={result.data.lend}
        score={affinity(comparison.commonSorted, mine.avgRatio, theirs.avgRatio)}
        friend={friend}
        friendName={friendName}
        userName={userName}
        userAvatar={userAvatar}
        ratingScale={ratingScale}
        historyData={historyData}
        onSelectFilm={setModalFilm}
      />
    );
  };

  return (
    <div className="ticket-posters space-y-5 text-[var(--theme-text)]">
      <div data-no-swipe role="radiogroup" aria-label="Comparer avec" className="scrollbar-hide -mx-4 flex gap-4 overflow-x-auto px-4 pb-1">
        {friends.length >= 2 && (
          <button
            type="button"
            role="radio"
            aria-checked={selected === 'band'}
            onClick={() => setSelected('band')}
            className="flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-1 font-outfit text-[12px] font-bold"
            style={{ borderColor: selected === 'band' ? ME : 'transparent', opacity: selected === 'band' ? 1 : 0.55 }}
          >
            <Users size={20} aria-hidden="true" />
            La bande
          </button>
        )}
        {friends.map((f) => {
          const active = f.friendCode === selected;
          return (
            <button
              key={f.friendCode}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setSelected(f.friendCode)}
              className="flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-1 font-outfit text-[12px] font-bold"
              style={{ borderColor: active ? ME : 'transparent', opacity: active ? 1 : 0.55 }}
            >
              <FriendAvatar name={f.displayName} url={f.avatarUrl} size={28} />
              {f.displayName || 'Cinéphile'}
            </button>
          );
        })}
      </div>
      {renderBody()}

      {modalFilm && createPortal(
        <FilmDetailModal
          film={modalFilm}
          ratingScale={ratingScale}
          onClose={() => setModalFilm(null)}
        />,
        document.body
      )}
    </div>
  );
}