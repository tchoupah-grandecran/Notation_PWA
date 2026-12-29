import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Heart, Sparkles, Users } from 'lucide-react';
import { compareWithFriend, syncActivity } from '../communityApi';
import { buildComparison, computeStats, formatScore } from '../communityStats';
import { EmptyState, FriendAvatar, Skeleton } from './communityUi';
import { SmartPoster } from './SmartPoster';

const PREVIEW = 8;
const LOVED = 0.8; // 4/5
const CLASH = 0.2; // 1 point sur 5
const ME = 'var(--compare-coral)';
const THEM = 'var(--compare-blue)';
const RULE = 'border-[var(--theme-border)]';
const MUTED = 'font-outfit text-[12px] leading-relaxed text-[var(--theme-text-secondary)]';
const ACTION = { background: 'var(--theme-accent)', color: 'var(--theme-action-ink)' };
const BUTTON = 'min-h-11 rounded-lg px-5 font-outfit text-[12px] font-semibold active:scale-[0.98] transition-transform';
const RHYTHM_IDS = ['durationCount', 'hours'];

/* ─── Briques ─────────────────────────────────────────────────────── */
function Section({ kicker, title, children }) {
  return (
    <section className={`border-t pt-6 ${RULE}`}>
      <p className="font-outfit text-[12px] text-[var(--theme-accent)]">{kicker}</p>
      <h2 className="mb-5 mt-1 font-galinoy text-[30px] italic leading-none">{title}</h2>
      {children}
    </section>
  );
}

function Poster({ film, className }) {
  return (
    <div className={className}>
      <div className="aspect-[2/3] w-full">
        <SmartPoster afficheInitiale={film.poster} titre={film.title} className="h-full w-full" />
      </div>
    </div>
  );
}

function Person({ name, label, url, color }) {
  return (
    <div className="flex w-16 shrink-0 flex-col items-center gap-1">
      <span className="rounded-full border-2 p-0.5" style={{ borderColor: color }}>
        <FriendAvatar name={name} url={url} size={40} />
      </span>
      <span className="w-full truncate text-center font-outfit text-[11px] font-semibold">{label}</span>
    </div>
  );
}

function Versus({ rows }) {
  return (
    <ul>
      {rows.map((row) => (
        <li key={row.id} className={`border-t py-3 ${RULE}`}>
          <p className={`mb-1 text-center ${MUTED}`}>{row.label}</p>
          <div className="grid grid-cols-2 text-center font-galinoy text-[28px] italic leading-none">
            <span style={{ color: ME }}>{row.fmtA}</span>
            <span className={`border-l ${RULE}`} style={{ color: THEM }}>{row.fmtB}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

function CompareSkeleton() {
  return (
    <div role="status" className="flex flex-col items-center gap-4 py-6">
      <span className="sr-only">Chargement de la comparaison…</span>
      <Skeleton className="h-48 w-full rounded-xl" />
      <Skeleton className="h-6 w-44 rounded-full" />
      <Skeleton className="h-12 w-full rounded-xl" />
    </div>
  );
}

/* ─── La séance à deux ────────────────────────────────────────────── */
function Duo({ comparison, friend, friendName, userName, userAvatar, ratingScale }) {
  const [showStats, setShowStats] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const { commonSorted, rows, genreRows, score, label } = comparison;

  const byEnthusiasm = [...commonSorted].sort((a, b) => b.mine + b.theirs - (a.mine + a.theirs));
  const loved = byEnthusiasm.filter(
    (f) => (f.mineHeart || f.mine >= LOVED) && (f.theirsHeart || f.theirs >= LOVED)
  );
  const fan = byEnthusiasm.slice(0, 3);
  // Le meilleur film au centre de l'éventail
  if (fan.length === 3) [fan[0], fan[1]] = [fan[1], fan[0]];

  const clash = commonSorted[0] && Math.abs(commonSorted[0].mine - commonSorted[0].theirs) >= CLASH - 0.001
    ? commonSorted[0]
    : null;
  const gap = commonSorted.length >= 3
    ? commonSorted.reduce((sum, f) => sum + Math.abs(f.mine - f.theirs), 0) / commonSorted.length
    : null;

  const figures = [
    score !== null && [`${Math.round(score * 100)} %`, 'd’affinité'],
    [commonSorted.length, commonSorted.length > 1 ? 'films en commun' : 'film en commun'],
    gap !== null && [formatScore(gap, ratingScale), `d’écart moyen sur ${ratingScale}`],
  ].filter(Boolean);

  const listed = showAll ? commonSorted : commonSorted.slice(0, PREVIEW);

  return (
    <div className="space-y-10">
      {/* Billet duo */}
      <header className="text-center">
        {fan.length > 0 && (
          <div className="flex items-end justify-center pb-4 pt-2">
            {fan.map((film, i) => {
              const main = fan.length < 3 || i === 1;
              return (
                <div
                  key={`${film.title}-${i}`}
                  className={main ? 'relative z-10 w-[40%] max-w-[170px]' : '-mx-3 mb-1 w-[30%] max-w-[130px]'}
                  style={{ transform: main ? 'none' : `rotate(${i === 0 ? -7 : 7}deg)` }}
                >
                  <Poster film={film} />
                </div>
              );
            })}
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <Person name={userName} label="Toi" url={userAvatar} color={ME} />
          <h2 className="min-w-0 font-galinoy text-[30px] italic leading-none">{label || 'La séance à deux'}</h2>
          <Person name={friend?.displayName} label={friendName} url={friend?.avatarUrl} color={THEM} />
        </div>
        <div className={`mt-5 flex border-y ${RULE}`}>
          {figures.map(([value, caption], i) => (
            <div key={caption} className={`flex-1 px-2 py-3 ${i ? `border-l ${RULE}` : ''}`}>
              <p className="font-galinoy text-[34px] italic leading-none">{value}</p>
              <p className={`mt-1 ${MUTED}`}>{caption}</p>
            </div>
          ))}
        </div>
        {commonSorted.length < 3 && (
          <p className={`mt-3 ${MUTED}`}>Encore trop peu de films en commun pour mesurer vos écarts.</p>
        )}
      </header>

      {loved.length > 0 && (
        <Section kicker="Vos coups de cœur" title="Là, rien à redire">
          <div className="grid grid-cols-3 gap-3">
            {loved.slice(0, 6).map((film, i) => (
              <div key={`${film.title}-${i}`} className="min-w-0">
                <Poster film={film} />
                <p className="mt-2 line-clamp-2 font-outfit text-[11px] leading-tight">{film.title}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {clash && (
        <Section kicker="La scène de ménage" title={clash.title}>
          <div className="flex items-center justify-between gap-3">
            {[['Toi', clash.mine, clash.mineHeart, ME], null, [friendName, clash.theirs, clash.theirsHeart, THEM]].map(
              (side) =>
                side ? (
                  <div key={side[3]} className="min-w-0 flex-1 text-center" style={{ color: side[3] }}>
                    <p className="font-galinoy text-[48px] italic leading-none">{formatScore(side[1], ratingScale)}</p>
                    <p className="truncate font-outfit text-[12px] font-semibold">{side[0]}</p>
                    {side[2] && <Heart size={12} fill="currentColor" className="mx-auto mt-1" aria-label="Coup de cœur" />}
                  </div>
                ) : (
                  <Poster key="poster" film={clash} className="w-[42%] max-w-[180px] shrink-0" />
                )
            )}
          </div>
          <p className={`mt-4 text-center ${MUTED}`}>
            {clash.mine > clash.theirs ? `À toi de convaincre ${friendName}.` : `${friendName} a des arguments à te présenter.`}
          </p>
        </Section>
      )}

      {/* Tous les chiffres */}
      <div className={`border-y ${RULE}`}>
        <button
          type="button"
          aria-expanded={showStats}
          onClick={() => setShowStats((v) => !v)}
          className="flex min-h-14 w-full items-center justify-between text-left font-galinoy text-[24px] italic"
        >
          Tous les chiffres
          <ChevronDown size={18} aria-hidden="true" className={showStats ? 'rotate-180' : ''} />
        </button>
      </div>

      {showStats && (
        <>
          <Section kicker="Côte à côte" title="Le face-à-face">
            <Versus rows={rows.filter((r) => !RHYTHM_IDS.includes(r.id) && r.id !== 'vo')} />
          </Section>
          <Section kicker="Genres et langues" title="Le programme">
            <Versus rows={[...genreRows, ...rows.filter((r) => r.id === 'vo')]} />
          </Section>
          <Section kicker="En salle" title="Le rythme">
            <Versus rows={rows.filter((r) => RHYTHM_IDS.includes(r.id))} />
          </Section>
          {commonSorted.length > 0 && (
            <Section kicker="Du plus disputé au plus consensuel" title="Vos films en commun">
              <ul>
                {listed.map((film, i) => (
                  <li key={`${film.title}-${i}`} className={`flex items-center gap-3 border-t py-3 ${RULE}`}>
                    <Poster film={film} className="w-12 shrink-0" />
                    <p className="min-w-0 flex-1 font-outfit text-[13px] font-semibold leading-snug">{film.title}</p>
                    <span className="font-galinoy text-[22px] italic" style={{ color: ME }} aria-label="Ta note">
                      {formatScore(film.mine, ratingScale)}
                    </span>
                    <span className="font-galinoy text-[22px] italic" style={{ color: THEM }} aria-label={`Note de ${friendName}`}>
                      {formatScore(film.theirs, ratingScale)}
                    </span>
                  </li>
                ))}
              </ul>
              {commonSorted.length > PREVIEW && (
                <button type="button" onClick={() => setShowAll((v) => !v)} className={`${BUTTON} mx-auto block text-[var(--theme-accent)]`}>
                  {showAll ? 'Réduire' : `Voir les ${commonSorted.length} films`}
                </button>
              )}
            </Section>
          )}
        </>
      )}
    </div>
  );
}

/* ─── Vue principale ──────────────────────────────────────────────── */
export function CompareView({ friends, userName, userAvatar, historyData, ratingScale, onOpenShare }) {
  const [selected, setSelected] = useState(null);
  const [results, setResults] = useState({});
  const requestedRef = useRef(new Set());

  useEffect(() => {
    if (friends.length === 0) setSelected(null);
    else if (!friends.some((f) => f.friendCode === selected)) setSelected(friends[0].friendCode);
  }, [friends, selected]);

  const load = useCallback(async (code) => {
    setResults((c) => ({ ...c, [code]: { status: 'loading' } }));
    try {
      try {
        await syncActivity(historyData, ratingScale);
      } catch {
        /* la comparaison reste possible avec l'ancien instantané */
      }
      const data = await compareWithFriend(code);
      setResults((c) => ({ ...c, [code]: { status: 'ready', data } }));
    } catch (err) {
      console.error('Erreur comparaison :', err);
      setResults((c) => ({ ...c, [code]: { status: 'error', error: err.message || 'Impossible de charger la comparaison.' } }));
    }
  }, [historyData, ratingScale]);

  useEffect(() => {
    if (selected && !requestedRef.current.has(selected)) {
      requestedRef.current.add(selected);
      void load(selected);
    }
  }, [selected, load]);

  const friend = friends.find((f) => f.friendCode === selected) || null;
  const friendName = friend?.displayName || 'Ton ami';
  const result = selected ? results[selected] : null;
  const mine = useMemo(() => computeStats(historyData, ratingScale).stats, [historyData, ratingScale]);
  const comparison = useMemo(() => {
    if (result?.status !== 'ready' || !result.data.stats || mine.totalFilms === 0) return null;
    return buildComparison({ mine, theirs: result.data.stats, common: result.data.common || [], ratingScale, friendName });
  }, [result, mine, ratingScale, friendName]);

  if (friends.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="Personne à comparer"
        text="Ajoute un ami pour comparer vos goûts, vos notes et vos films en commun."
        action={
          <button type="button" onClick={onOpenShare} className={`mt-6 ${BUTTON}`} style={ACTION}>
            Ajouter un ami
          </button>
        }
      />
    );
  }

  const renderBody = () => {
    if (!result || result.status === 'loading') return <CompareSkeleton />;
    if (result.status === 'error') {
      return (
        <div className="text-center" role="alert">
          <p className="mb-4 font-outfit text-[13px] text-red-500">{result.error}</p>
          <button type="button" onClick={() => void load(selected)} className={BUTTON} style={ACTION}>Réessayer</button>
        </div>
      );
    }
    if (mine.totalFilms === 0) {
      return <EmptyState icon={Sparkles} title="Ton journal est vide" text="Note quelques séances, puis reviens comparer tes stats." />;
    }
    if (!comparison) {
      return (
        <EmptyState
          icon={Sparkles}
          title="Stats pas encore partagées"
          text={`Les statistiques de ${friendName} apparaîtront après sa prochaine visite de l’onglet Amis.`}
        />
      );
    }
    return (
      <Duo
        key={selected}
        comparison={comparison}
        friend={friend}
        friendName={friendName}
        userName={userName}
        userAvatar={userAvatar}
        ratingScale={ratingScale}
      />
    );
  };

  return (
    <div className="ticket-posters space-y-5 text-[var(--theme-text)]">
      <div
        data-no-swipe
        role="radiogroup"
        aria-label="Comparer avec"
        className="scrollbar-hide -mx-4 flex gap-2 overflow-x-auto px-4 pb-1"
      >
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
              style={{ borderColor: active ? THEM : 'transparent', opacity: active ? 1 : 0.55 }}
            >
              <FriendAvatar name={f.displayName} url={f.avatarUrl} size={28} />
              {f.displayName || 'Cinéphile'}
            </button>
          );
        })}
      </div>
      {renderBody()}
    </div>
  );
}