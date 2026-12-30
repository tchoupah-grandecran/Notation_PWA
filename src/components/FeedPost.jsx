import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Heart, PopcornIcon, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import { fetchTmdbPoster } from '../communityApi';
import { formatScore } from '../communityStats';
import { UI_LAYERS } from '../uiLayers';
import { FriendAvatar, Skeleton } from './communityUi';

/*
 * Contrat attendu (réactions PAR POST) :
 *   group.reactions = { like: [...], dislike: [...], watch: [...] }   // reactors : { mine, friendCode, displayName, avatarUrl }
 *   onReact(group, kind, active)                                      // active = true pour ajouter, false pour retirer
 */

/* ─── Constantes & formats ────────────────────────────────────────── */
const MAX_NAMES = 3;
const WIDE = 58; // largeurs relatives des deux colonnes
const NARROW = 42;

const REACTIONS = [
  { kind: 'like', Icon: ThumbsUp, fillable: true, label: 'J’aime' },
  { kind: 'dislike', Icon: ThumbsDown, fillable: true, label: 'Je n’aime pas' },
  { kind: 'watch', Icon: PopcornIcon, fillable: false, label: 'À voir', short: 'À voir' },
];

// Conjugaisons : un ami · plusieurs amis · moi seul · moi + d'autres
const VERBS = {
  like: { one: 'a aimé', many: 'ont aimé', you: 'as aimé', youAnd: 'avez aimé' },
  dislike: { one: 'n’a pas aimé', many: 'n’ont pas aimé', you: 'n’as pas aimé', youAnd: 'n’avez pas aimé' },
  watch: { one: 'veut voir', many: 'veulent voir', you: 'veux voir', youAnd: 'voulez voir' },
};

const hasRating = (entry) => entry.rating !== null && entry.rating !== undefined && entry.scale > 0;

const daysSince = (iso) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((today - new Date(`${iso}T00:00:00`)) / 86_400_000);
};

const formatWatched = (iso) => {
  if (!iso) return '';
  const days = daysSince(iso);
  if (days <= 0) return 'Aujourd’hui';
  if (days === 1) return 'Hier';
  if (days < 7) return `Il y a ${days} jours`;
  if (days < 30) {
    const weeks = Math.floor(days / 7);
    return `Il y a ${weeks} semaine${weeks > 1 ? 's' : ''}`;
  }
  const date = new Date(`${iso}T00:00:00`);
  return date.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
};

const sectionOf = (group) => {
  if (!group.latest) return 'Plus tôt';
  const days = daysSince(group.latest);
  if (days < 7) return 'Ces 7 derniers jours';
  if (days < 14) return 'La semaine d’avant';
  return 'Plus tôt';
};

const reactorName = (reactor) => (reactor.mine ? 'Toi' : reactor.displayName || 'Un ami');

const joinNames = (names) =>
  names.length > 1 ? `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}` : names[0];

/* « Léa, Tom et toi » */
const whoLabel = (entries) => {
  const friends = entries.filter((entry) => entry.who !== 'me').map((entry) => entry.name);
  const parts = friends.slice(0, 2);
  const rest = friends.length - parts.length;
  if (rest > 0) parts.push(`${rest} autre${rest > 1 ? 's' : ''}`);
  if (entries.some((entry) => entry.who === 'me')) parts.push(parts.length ? 'toi' : 'Toi');
  return joinNames(parts);
};

/* « Léa, Tom et 2 autres ont aimé ce film » */
function reactionSentence(kind, list) {
  const verbs = VERBS[kind];
  const mine = list.some((reactor) => reactor.mine);
  const others = list.filter((reactor) => !reactor.mine).map((reactor) => reactor.displayName || 'Un ami');
  const total = list.length;

  if (mine && others.length === 0) return `Tu ${verbs.you} ce film`;

  const names = total <= MAX_NAMES
    ? [...others, ...(mine ? ['toi'] : [])]
    : [...others.slice(0, 2), `${total - 2} autres`];
  const verb = total > MAX_NAMES ? verbs.many : mine ? verbs.youAnd : total > 1 ? verbs.many : verbs.one;
  return `${joinNames(names)} ${verb} ce film`;
}

/* Note du post : celle de la personne, ou la moyenne du groupe, sur MON échelle */
const groupScore = (entries, ratingScale) => {
  const rated = entries.filter(hasRating);
  if (!rated.length) return null;
  const ratio = rated.reduce((sum, entry) => sum + entry.rating / entry.scale, 0) / rated.length;
  return { value: formatScore(ratio, ratingScale), isAverage: rated.length > 1 };
};

const reactionLines = (group) => REACTIONS
  .map(({ kind }) => ({ kind, list: group.reactions?.[kind] || [] }))
  .filter(({ list }) => list.length > 0);

const person = (entry, userName, userAvatar) => ({
  key: entry.id,
  name: entry.who === 'me' ? userName : entry.name,
  url: entry.who === 'me' ? userAvatar : entry.avatarUrl,
});

/* ─── Briques ─────────────────────────────────────────────────────── */
function Avatars({ entries, userName, userAvatar, size }) {
  return (
    <span className="flex items-end">
      {entries.slice(0, 3).map((entry, index) => {
        const { key, name, url } = person(entry, userName, userAvatar);
        return (
          <span key={key} className="flex" style={{ marginLeft: index ? -8 : 0, filter: 'drop-shadow(0 2px 4px rgba(0,0,0,.6))' }}>
            <FriendAvatar name={name} url={url} size={size} />
          </span>
        );
      })}
    </span>
  );
}

/* Affiche 2:3 : liens connus, puis TMDB, puis un cadre avec le titre. */
function Poster({ posters, tmdbId, title }) {
  const [attempt, setAttempt] = useState(0);
  const [fetched, setFetched] = useState(null); // null = pas encore essayé · '' = rien trouvé

  useEffect(() => {
    if (attempt < posters.length || fetched !== null || !tmdbId) return undefined;
    let cancelled = false;
    fetchTmdbPoster(tmdbId).then((url) => {
      if (!cancelled) setFetched(url || '');
    });
    return () => {
      cancelled = true;
    };
  }, [attempt, posters, fetched, tmdbId]);

  const candidates = fetched && !posters.includes(fetched) ? [...posters, fetched] : posters;
  const src = candidates[attempt];

  return (
    <div
      className="relative aspect-[2/3] w-full overflow-hidden rounded-xl"
      style={{ background: 'color-mix(in srgb, var(--theme-text) 8%, var(--theme-surface))' }}
    >
      {src ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          onError={() => setAttempt((current) => current + 1)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div aria-hidden="true" className="flex h-full items-end p-3">
          <span className="break-words text-left font-galinoy text-[20px] italic leading-tight text-[var(--theme-text)]">{title}</span>
        </div>
      )}
    </div>
  );
}

function ScoreBadge({ score, heart }) {
  if (!score && !heart) return null;
  return (
    <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-lg bg-black/75 px-2 py-1 font-outfit text-[13px] font-bold tabular-nums text-white">
      {score?.value}
      {heart && <Heart size={12} fill="#F07A64" color="#F07A64" aria-hidden="true" />}
    </span>
  );
}

/* Bouton transparent qui couvre tout le post */
const OpenButton = ({ label, onClick }) => (
  <button
    type="button"
    aria-label={label}
    aria-haspopup="dialog"
    onClick={onClick}
    className="absolute inset-0 z-20 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
  />
);

function ReactionCounts({ group }) {
  const lines = reactionLines(group);
  if (!lines.length) return null;
  return (
    <span className="mt-1 flex flex-wrap items-center gap-x-3 font-outfit text-[12px] text-[var(--theme-text-secondary)]">
      {lines.map(({ kind, list }) => {
        const { Icon } = REACTIONS.find((reaction) => reaction.kind === kind);
        return (
          <span key={kind} className="inline-flex items-center gap-1">
            <Icon size={13} aria-hidden="true" /> {list.length}
          </span>
        );
      })}
    </span>
  );
}

/* ─── Posts du mur ────────────────────────────────────────────────── */
function Card({ group, userName, userAvatar, ratingScale, onOpen }) {
  const { entries, film } = group;
  const mineOnly = entries.every((entry) => entry.who === 'me');
  const quoted = [...entries].reverse().find((entry) => entry.who !== 'me' && entry.comment);
  const who = whoLabel(entries);
  const score = groupScore(entries, ratingScale);
  const heart = entries.some((entry) => entry.heart);
  const received = mineOnly ? reactionLines(group) : [];

  return (
    <article className="relative text-left">
      <div className="relative">
        <Poster key={group.posters.join('|')} posters={group.posters} tmdbId={film.tmdbId} title={film.title} />
        <span className="absolute left-2 top-3"><Avatars entries={entries} userName={userName} userAvatar={userAvatar} size={28} /></span>
        <ScoreBadge score={score} heart={heart} />
      </div>
      <p className="mt-2 line-clamp-2 break-words font-outfit text-[13px] font-bold leading-snug text-[var(--theme-text)]">{film.title}</p>
      <p className="font-outfit text-[11px] text-[var(--theme-text-secondary)]">
        {who}{group.latest && ` · ${formatWatched(group.latest)}`}
      </p>
      {quoted ? (
        <p className="mt-1.5 line-clamp-3 break-words font-galinoy text-[16px] italic leading-tight text-[var(--theme-text)]">
          « {quoted.comment} »
        </p>
      ) : (
        film.genre && <p className="font-outfit text-[11px] text-[var(--theme-text-secondary)]">{film.genre}</p>
      )}
      {mineOnly
        ? received.map(({ kind, list }) => (
          <p key={kind} className="mt-1 font-outfit text-[12px] leading-snug text-[var(--theme-accent)]">{reactionSentence(kind, list)}</p>
        ))
        : <ReactionCounts group={group} />}
      <OpenButton label={`Voir les avis sur ${film.title}, ${who}${score ? `, note ${score.value}` : ''}`} onClick={onOpen} />
    </article>
  );
}

function HeroCard({ group, userName, userAvatar, ratingScale, onOpen }) {
  const { entries, film } = group;
  const quoted = [...entries].reverse().find((entry) => entry.who !== 'me' && entry.comment);
  const score = groupScore(entries, ratingScale);

  return (
    <article className="relative flex gap-3 text-left">
      <div className="w-[50%] max-w-[240px] shrink-0">
        <Poster key={group.posters.join('|')} posters={group.posters} tmdbId={film.tmdbId} title={film.title} />
      </div>
      <div className="min-w-0 flex-1 self-center">
        <Avatars entries={entries} userName={userName} userAvatar={userAvatar} size={34} />
        <p className="mt-2 break-words font-outfit text-[15px] font-bold leading-snug text-[var(--theme-text)]">{film.title}</p>
        <p className="font-outfit text-[12px] text-[var(--theme-text-secondary)]">
          {whoLabel(entries)}{group.latest && ` · ${formatWatched(group.latest)}`}
        </p>
        {score && (
          <p className="mt-3 font-outfit text-[11px] text-[var(--theme-text-secondary)]">
            <span className="mr-1 font-galinoy text-[40px] italic leading-none text-[var(--theme-accent)]">{score.value}</span>
            /{ratingScale}{score.isAverage && ' en moyenne'}
          </p>
        )}
        {quoted && (
          <p className="mt-2 line-clamp-3 break-words font-galinoy text-[17px] italic leading-tight text-[var(--theme-text)]">
            « {quoted.comment} »
          </p>
        )}
        <ReactionCounts group={group} />
      </div>
      <OpenButton label={`Voir les avis sur ${film.title}, ${whoLabel(entries)}`} onClick={onOpen} />
    </article>
  );
}

/* Répartit les posts : amis plutôt à gauche (large), moi plutôt à droite, hauteurs équilibrées */
function splitColumns(groups) {
  const columns = [[], []];
  const heights = [0, 0];
  const widths = [WIDE, NARROW];
  groups.forEach((group) => {
    const mineOnly = group.entries.every((entry) => entry.who === 'me');
    const preferred = mineOnly ? 1 : 0;
    const other = 1 - preferred;
    const target = heights[preferred] <= heights[other] + 40 ? preferred : other;
    columns[target].push(group);
    const quoted = group.entries.some((entry) => entry.who !== 'me' && entry.comment);
    heights[target] += widths[target] * 1.5 + (quoted ? 36 : 22);
  });
  return columns;
}

/* ─── Feuille « avis détaillés » ──────────────────────────────────── */
function DetailSheet({ group, userName, userAvatar, ratingScale, onReact, onClose }) {
  const closeRef = useRef(null);
  const { film, entries } = group;
  const score = groupScore(entries, ratingScale);
  const seenByMe = entries.some((entry) => entry.who === 'me');
  const canReact = entries.some((entry) => entry.who !== 'me');

  useEffect(() => {
    const opener = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return createPortal(
    <>
      <div data-no-swipe className="app-modal-backdrop fixed inset-0" style={{ zIndex: UI_LAYERS.filterBackdrop }} onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        data-no-swipe
        aria-modal="true"
        aria-label={`Avis sur ${film.title}`}
        className="app-modal-panel fixed bottom-0 left-0 right-0 mx-auto flex max-h-[88dvh] max-w-[560px] flex-col rounded-t-[24px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-left"
        style={{ zIndex: UI_LAYERS.filterSheet, paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="flex shrink-0 justify-end px-2 pt-2">
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Fermer" className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--theme-text-secondary)]">
            <X size={20} />
          </button>
        </div>

        <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-4">
          <div className="flex items-end gap-4">
            <div className="w-28 shrink-0">
              <Poster key={group.posters.join('|')} posters={group.posters} tmdbId={film.tmdbId} title={film.title} />
            </div>
            <div className="min-w-0">
              <h2 className="break-words font-galinoy text-[26px] italic leading-tight text-[var(--theme-text)]">{film.title}</h2>
              {film.genre && <p className="mt-1 font-outfit text-[12px] text-[var(--theme-text-secondary)]">{film.genre}</p>}
              {!seenByMe && <p className="font-outfit text-[12px] text-[var(--theme-text-secondary)]">Tu ne l’as pas encore vu</p>}
              {score && (
                <p className="mt-2 font-outfit text-[12px] text-[var(--theme-text-secondary)]">
                  <span className="mr-1 font-galinoy text-[36px] italic leading-none text-[var(--theme-accent)]">{score.value}</span>
                  /{ratingScale}{score.isAverage && ' en moyenne'}
                </p>
              )}
            </div>
          </div>

          <ul className="mt-5 space-y-4">
            {entries.map((entry) => {
              const { name, url } = person(entry, userName, userAvatar);
              return (
                <li key={entry.id} className="flex gap-3">
                  <FriendAvatar name={name} url={url} size={34} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 font-outfit text-[14px] text-[var(--theme-text)]">
                      <strong>{entry.who === 'me' ? 'Toi' : entry.name}</strong>
                      <span className="font-semibold text-[var(--theme-accent)]">
                        {hasRating(entry) ? `${String(entry.rating).replace('.', ',')}/${entry.scale}` : 'vu, sans note'}
                      </span>
                      {entry.heart && <Heart size={13} fill="currentColor" className="text-[var(--theme-accent)]" aria-label="Coup de cœur" />}
                    </p>
                    <p className="font-outfit text-[11px] text-[var(--theme-text-secondary)]">{formatWatched(entry.watchedOn)}</p>
                    {entry.comment && (
                      <p className="mt-1 whitespace-pre-line break-words font-outfit text-[14px] leading-relaxed text-[var(--theme-text)]">{entry.comment}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {reactionLines(group).map(({ kind, list }) => (
            <p key={kind} className="mt-3 font-outfit text-[12px] text-[var(--theme-text-secondary)]">{reactionSentence(kind, list)}</p>
          ))}
        </div>

        {canReact && (
          <div role="group" aria-label="Réagir" className="flex shrink-0 gap-2 border-t border-[var(--theme-border)] px-5 py-3">
            {REACTIONS.map(({ kind, Icon, fillable, label, short }) => {
              const list = group.reactions?.[kind] || [];
              const mine = list.some((reactor) => reactor.mine);
              return (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={mine}
                  aria-label={list.length ? `${label} (${list.map(reactorName).join(', ')})` : label}
                  onClick={() => onReact(group, kind, !mine)}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full border font-outfit text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
                  style={{
                    color: mine ? 'var(--theme-accent)' : 'var(--theme-text-secondary)',
                    borderColor: mine ? 'var(--theme-accent)' : 'var(--theme-border)',
                  }}
                >
                  <Icon size={18} fill={mine && fillable ? 'currentColor' : 'none'} aria-hidden="true" />
                  {short && <span>{short}</span>}
                  {list.length > 0 && <span>{list.length}</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </>,
    document.body,
  );
}

/* ─── Mur ─────────────────────────────────────────────────────────── */
export function FeedWall({ groups, userName, userAvatar, ratingScale, onReact }) {
  const [openKey, setOpenKey] = useState(null);
  const openGroup = groups.find((group) => group.key === openKey);
  const shared = { userName, userAvatar, ratingScale };

  // `groups` arrive déjà trié du plus récent au plus ancien
  const sections = new Map();
  groups.forEach((group) => {
    const title = sectionOf(group);
    if (!sections.has(title)) sections.set(title, []);
    sections.get(title).push(group);
  });

  return (
    <div className="space-y-6">
      {[...sections].map(([title, list], sectionIndex) => {
        // Vedette : uniquement dans la période la plus récente, pour garder la chronologie
        const hero = sectionIndex === 0 ? list.find((group) => group.entries.length >= 2) : null;
        const columns = splitColumns(list.filter((group) => group !== hero));
        return (
          <section key={title} aria-label={title}>
            <h2 className="mb-3 font-outfit text-[12px] font-semibold text-[var(--theme-text-secondary)]">{title}</h2>
            {hero && (
              <div className="mb-5">
                <HeroCard group={hero} {...shared} onOpen={() => setOpenKey(hero.key)} />
              </div>
            )}
            <div className="flex items-start gap-2.5">
              {columns.map((column, index) => (
                <div key={index} className="min-w-0 space-y-5" style={{ flex: `${index ? NARROW : WIDE} 1 0%` }}>
                  {column.map((group) => (
                    <Card key={group.key} group={group} {...shared} onOpen={() => setOpenKey(group.key)} />
                  ))}
                </div>
              ))}
            </div>
          </section>
        );
      })}
      {openGroup && <DetailSheet group={openGroup} {...shared} onReact={onReact} onClose={() => setOpenKey(null)} />}
    </div>
  );
}

/* ─── Skeleton ────────────────────────────────────────────────────── */
export function FeedSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Chargement du fil d’actualité…</span>
      <div aria-hidden="true" className="flex items-start gap-2.5">
        {[WIDE, NARROW].map((width) => (
          <div key={width} className="space-y-5" style={{ flex: `${width} 1 0%` }}>
            {[0, 1].map((i) => <Skeleton key={i} className="aspect-[2/3] w-full rounded-xl" />)}
          </div>
        ))}
      </div>
    </div>
  );
}