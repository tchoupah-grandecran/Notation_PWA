import { useEffect, useState } from 'react';
import { compareWithFriend, syncActivity } from '../communityApi';
import { computeStats, formatScore, normalizeTitle } from '../communityStats';
import { Skeleton } from './communityUi';
import { FilmDetailModal } from './FilmDetailModal';
import { affinity, Poster, Seat, Section } from './compareShared';
import { createPortal } from 'react-dom';

const ME = 'var(--theme-accent)';
const THEM = 'var(--theme-text)';
const MUTED = 'font-outfit text-[12px] leading-relaxed text-[var(--theme-text-secondary)]';
const nameOf = (friend) => friend.displayName || 'Cinéphile';
const gapOf = (f) => Math.abs(f.mine - f.theirs);

function toModalFilm(film, { ratingScale, ratio, heart, isMine, historyData }) {
  const posters = film?.posters?.length ? film.posters : [film?.poster].filter(Boolean);
  const norm = normalizeTitle(film?.title);

  // Si l'utilisateur a déjà vu le film, on renvoie sa vraie fiche complète du journal
  const myEntry = Array.isArray(historyData)
    ? historyData.find((h) => normalizeTitle(h?.titre) === norm)
    : null;

  if (myEntry) {
    return {
      ...myEntry,
      affiche: myEntry.affiche || posters[0] || null,
    };
  }

  // Sinon (film d'un ami / pas encore vu), fiche légère
  const numericNote = typeof ratio === 'number' ? Math.round(ratio * ratingScale * 10) / 10 : '';
  return {
    titre: film?.title || 'Film sans titre',
    affiche: posters[0] || null,
    tmdbId: film?.tmdbId || null,
    note: numericNote !== '' ? String(numericNote) : '',
    coupDeCoeur: Boolean(heart),
    commentaire: film?.comment || '',
    date: film?.watchedOn || '',
    genre: film?.genre || '',
    _fromComparison: true,
    _isMine: isMine,
  };
}

/* ─── La salle : les deux plus proches à tes côtés, les autres derrière ─── */
function Room({ members, userName, userAvatar, onSelect }) {
  const seat = (m) => (
    <button type="button" onClick={() => onSelect(m.friend.friendCode)} aria-label={`Ouvrir le duo avec ${nameOf(m.friend)}${m.score === null ? '' : `, ${Math.round(m.score * 100)} % d’affinité`}`}>
      <Seat name={m.friend.displayName} label={nameOf(m.friend)} url={m.friend.avatarUrl} color={THEM} />
      <span className={`block text-center ${MUTED}`}>{m.score === null ? 'à découvrir' : `${Math.round(m.score * 100)} %`}</span>
    </button>
  );
  const [left, right, ...others] = members;
  const offset = (m) => (m.score === null ? 37 : 24 + (1 - m.score) * 13);

  return (
    <div>
      <svg viewBox="0 0 300 24" className="mb-4 w-full" aria-hidden="true">
        <path d="M20 20 Q150 -4 280 20" fill="none" stroke={THEM} strokeOpacity=".2" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <div className="relative h-[112px]">
        <div className="absolute left-1/2 top-0 -translate-x-1/2">
          <Seat name={userName} label="Toi" url={userAvatar} color={ME} />
        </div>
        {[left, right].map((m, i) => m && (
          <div key={m.friend.friendCode} className="absolute top-0 -translate-x-1/2" style={{ left: `${50 + (i ? 1 : -1) * offset(m)}%` }}>
            {seat(m)}
          </div>
        ))}
      </div>
      {others.length > 0 && (
        <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-3">
          {others.map((m) => <div key={m.friend.friendCode}>{seat(m)}</div>)}
        </div>
      )}
    </div>
  );
}

/* ─── Calculs de groupe ───────────────────────────────────────────── */
function toWatch(members) {
  const films = new Map();
  members.forEach(({ friend, lend }) => lend.forEach((film) => {
    const key = normalizeTitle(film.title);
    const entry = films.get(key) || { ...film, fans: [] };
    entry.fans.push({ name: nameOf(friend), ratio: film.ratio });
    films.set(key, entry);
  }));
  // Le tri est stable : à nombre égal, les plus récents de chacun restent devant
  return [...films.values()].sort((a, b) => b.fans.length - a.fans.length).slice(0, 10);
}

function buildTitles(members, myAvg, scale) {
  const note = (ratio) => `${formatScore(ratio, scale)}/${scale}`;
  const titles = [];

  const people = [
    { name: 'Toi', avg: myAvg, me: true },
    ...members.map((m) => ({ name: nameOf(m.friend), avg: m.avg, common: m.common })),
  ].filter((p) => p.avg != null).sort((a, b) => a.avg - b.avg);

  const average = (label, person, sign) => {
    const common = person.me ? members.find((m) => m.common.length)?.common : person.common;
    const key = person.me ? 'mine' : 'theirs';
    const film = [...(common || [])].sort((a, b) => sign * (b[key] - a[key]))[0];
    if (film) titles.push({ label, name: person.name, proof: `${note(film[key])} à « ${film.title} »` });
  };
  if (people.length > 1 && people[0].avg < people[people.length - 1].avg) {
    average('La note la plus sévère', people[0], -1);
    average('La note la plus généreuse', people[people.length - 1], 1);
  }

  const scored = members.filter((m) => m.score !== null);
  const soul = scored[0];
  const rival = scored.length > 1 ? scored[scored.length - 1] : null;
  const shared = soul?.common.find((f) => f.mine >= 0.8 && f.theirs >= 0.8);
  if (shared) titles.push({ label: 'Ton âme sœur', name: nameOf(soul.friend), proof: `Vous avez adoré « ${shared.title} »` });
  const fight = rival && [...rival.common].sort((a, b) => gapOf(b) - gapOf(a))[0];
  if (fight && gapOf(fight) > 0) {
    titles.push({ label: 'Ton meilleur adversaire', name: nameOf(rival.friend), proof: `« ${fight.title} » : toi ${note(fight.mine)}, en face ${note(fight.theirs)}` });
  }
  return titles;
}

/* ─── La carte du moment : un seul fait par visite ────────────────── */
function buildFacts(members, watch, scale) {
  const note = (ratio) => `${formatScore(ratio, scale)}/${scale}`;
  const gems = watch.slice(0, 3).map((film) => ({
    title: 'La pépite', film,
    text: `${film.fans.map((f) => `${f.name} (${note(f.ratio)})`).join(' et ')} ${film.fans.length > 1 ? 'ont' : 'a'} aimé ce film. Tu ne l’as pas vu.`,
  }));
  const fights = members.flatMap((m) => {
    const film = [...m.common].sort((a, b) => gapOf(b) - gapOf(a))[0];
    return film && gapOf(film) >= 0.199
      ? [{ title: 'Le désaccord', film, text: `Toi ${note(film.mine)}, ${nameOf(m.friend)} ${note(film.theirs)}.` }]
      : [];
  });
  return [...gems, ...fights];
}

export function BandView({ friends, userName, userAvatar, historyData, ratingScale, onSelect }) {
  const [state, setState] = useState({ status: 'loading', members: [] });
  const [modalFilm, setModalFilm] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [seed] = useState(Math.random);
  const myAvg = computeStats(historyData, ratingScale).stats.avgRatio;

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading', members: [] });
    (async () => {
      try {
        await syncActivity(historyData, ratingScale);
      } catch {
        /* l'ancien instantané suffit */
      }
      const seen = (historyData || []).map((f) => normalizeTitle(f?.titre).slice(0, 120)).filter(Boolean);
      const results = await Promise.allSettled(friends.map((f) => compareWithFriend(f.friendCode, seen)));
      if (cancelled) return;
      const members = results.flatMap((r, i) => r.status === 'fulfilled'
        ? [{ friend: friends[i], avg: r.value.stats?.avgRatio ?? null, common: r.value.common || [], lend: r.value.lend?.forMe || [] }]
        : []);
      setState({ status: members.length ? 'ready' : 'error', members });
    })();
    return () => { cancelled = true; };
  }, [friends, historyData, ratingScale, attempt]);

  if (state.status === 'loading') {
    return (
      <div role="status">
        <span className="sr-only">Chargement de la bande…</span>
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }
  if (state.status === 'error') {
    return (
      <div role="alert" className="text-center font-outfit text-[13px]">
        <p className="mb-3 text-red-500">Impossible de charger la bande.</p>
        <button type="button" onClick={() => setAttempt((n) => n + 1)} className="min-h-11 px-5 font-semibold" style={{ color: ME }}>Réessayer</button>
      </div>
    );
  }

  const members = state.members
    .map((m) => ({ ...m, score: affinity(m.common, myAvg, m.avg) }))
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  const watch = toWatch(members);
  const facts = buildFacts(members, watch, ratingScale);
  const fact = facts[Math.floor(seed * facts.length)];
  const titles = buildTitles(members, myAvg, ratingScale);

  const openFactFilm = (currentFact) => {
    const film = currentFact.film;
    const isDisagreement = typeof film.mine === 'number';
    setModalFilm(
      toModalFilm(film, {
        ratingScale,
        ratio: isDisagreement ? film.mine : film.ratio,
        heart: Boolean(film.mineHeart || film.theirsHeart),
        isMine: isDisagreement,
        historyData,
      })
    );
  };

  return (
    <div className="space-y-9">
      <Room members={members} userName={userName} userAvatar={userAvatar} onSelect={onSelect} />

      {fact && (
        <Section title={fact.title}>
          <div className="flex items-center gap-4">
            <Poster
              film={fact.film}
              className="w-[40%] max-w-[170px] shrink-0"
              onSelect={() => openFactFilm(fact)}
            />
            <div className="min-w-0 flex-1">
              <p className="font-outfit text-[16px] font-semibold leading-snug">{fact.film.title}</p>
              <p className="mt-2 font-outfit text-[13px] leading-relaxed">{fact.text}</p>
            </div>
          </div>
        </Section>
      )}

      {watch.length > 0 && (
        <Section title="À voir">
          <div className="grid grid-cols-3 gap-3">
            {watch.map((film) => (
              <div key={normalizeTitle(film.title)} className="min-w-0">
                <Poster
                  film={film}
                  onSelect={(f) =>
                    setModalFilm(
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
                <p className="mt-2 line-clamp-2 font-outfit text-[11px] font-semibold leading-tight">{film.title}</p>
                <p className={`truncate ${MUTED}`}>{film.fans.map((f) => f.name).join(', ')}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {titles.length > 0 && (
        <Section title="Les titres">
          <ul>
            {titles.map((t) => (
              <li key={t.label} className="border-t border-[var(--theme-border)] py-3 font-outfit first:border-t-0">
                <p className="flex justify-between gap-3 text-[14px] font-semibold">
                  <span>{t.label}</span>
                  <span className="truncate" style={{ color: ME }}>{t.name}</span>
                </p>
                <p className={MUTED}>{t.proof}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}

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