import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Heart, PopcornIcon, ThumbsDown, ThumbsUp } from 'lucide-react';
import { fetchTmdbPoster } from '../communityApi';
import { formatScore, normalizeTitle, toIsoDate } from '../communityStats';
import { FriendAvatar, Skeleton } from './communityUi';

/*
- Contrat attendu (réactions PAR POST) :
-   group.reactions = { like: [...], dislike: [...], watch: [...] }   // reactors : { mine, friendCode, displayName, avatarUrl }
-   onReact(group, kind, active)                                      // active = true pour ajouter, false pour retirer
 */

/* ─── Constantes & formats ────────────────────────────────────────── */
const MAX_NAMES = 3;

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

const person = (entry, userName, userAvatar) => ({
  key: entry.id,
  name: entry.who === 'me' ? userName : entry.name,
  url: entry.who === 'me' ? userAvatar : entry.avatarUrl,
});

/* ─── Panneau libre : réglages ────────────────────────────────────── */
// Largeurs en part du panneau. Deux billets voisins doivent tenir côte à côte (≈ 100 % au total).
const FRIEND_WIDTHS = { short: 0.48, medium: 0.5, long: 0.51 };
const MINE_WIDTHS = [0.4, 0.43, 0.45];
const TILTS = [-1.2, 1, 0.7, -0.9, 1.2, -0.6];
const GAP = 14;     // espace vertical entre deux billets
const OVERLAP = 4;  // chevauchement latéral toléré (collage)
const NOTCH = 12;   // même rayon que .ticket-top (History)

const hash = (value) => [...String(value)].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);

/* Fond des trous : couleur de la page + ombre portée par l’affiche (régler les deux opacités) */
const HOLE_DEPTH = 'linear-gradient(to bottom, rgba(0,0,0,.24) 20%, rgba(0,0,0,.04) 80%), var(--theme-bg)';

/* Haut du talon : quarts de cercle qui complètent ceux de .ticket-top */
const STUB_MASK = ['0', '100%']
  .map((x) => `radial-gradient(circle at ${x} 0, transparent ${NOTCH}px, #000 ${NOTCH + 0.5}px) ${x === '0' ? 'left' : 'right'} / 51% 100% no-repeat`)
  .join(', ');
const STUB_STYLE = { mask: STUB_MASK, WebkitMask: STUB_MASK, clipPath: 'inset(0 1px)' };

/* Place chaque billet dans le creux le plus haut disponible */
function pack(items, boardWidth) {
  const skyline = new Array(Math.ceil(boardWidth)).fill(0);
  const positions = {};
  let height = 0;
  items.forEach(({ key, width, height: h }, index) => {
    const max = Math.max(0, Math.floor(boardWidth - width));
    let best = null;
    for (let step = 0; step <= max + 1; step += 2) {
      const x = Math.min(step, max);
      const from = x + OVERLAP;
      const to = Math.min(skyline.length, Math.floor(x + width) - OVERLAP);
      let top = 0;
      let sum = 0;
      for (let i = from; i < to; i += 1) {
        top = Math.max(top, skyline[i]);
        sum += skyline[i];
      }
      const waste = top - sum / Math.max(1, to - from); // vide laissé sous le billet
      const cost = top + waste * 0.6 + Math.min(x, max - x) * 0.25 + (index % 2 ? max - x : x) * 0.01; // attire vers les bords
      if (!best || cost < best.cost) best = { x, top, from, to, cost };
    }
    const y = best.top ? best.top + GAP : 0;
    positions[key] = { left: best.x, top: y };
    skyline.fill(y + h, best.from, best.to);
    height = Math.max(height, y + h);
  });
  return { positions, height };
}

/* Mesure la hauteur réelle des billets, puis les place (recalcul à chaque changement de taille) */
function useFreeBoard(keys) {
  const boardRef = useRef(null);
  const nodes = useRef(new Map());
  const [layout, setLayout] = useState({ positions: {}, height: 0 });
  const signature = keys.join('|');

  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return undefined;
    const update = () => {
      const items = signature.split('|').map((key) => {
        const node = nodes.current.get(key);
        return node && { key, width: node.offsetWidth, height: node.offsetHeight };
      }).filter(Boolean);
      if (board.clientWidth) setLayout(pack(items, board.clientWidth));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(board);
    nodes.current.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [signature]);

  const register = (key) => (node) => {
    if (node) nodes.current.set(key, node);
    else nodes.current.delete(key);
  };

  return { boardRef, register, ...layout };
}

/* Affiche 2:3 (découpe .ticket-top du CSS global) : liens connus, puis TMDB, puis un cadre avec le titre. */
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
      className="ticket-top relative w-full overflow-hidden rounded-t-xl"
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

/* Ma séance la plus récente pour ce film (la fiche attend une ligne de mon journal) */
function findMyFilm(historyData, film) {
  const name = normalizeTitle(film.title);
  const matches = (historyData || []).filter((row) =>
    (film.tmdbId && String(row.tmdbId || '') === String(film.tmdbId)) || normalizeTitle(row.titre) === name);
  return matches.sort((a, b) => (toIsoDate(b.date) || '').localeCompare(toIsoDate(a.date) || ''))[0] || null;
}

/* Reconstruit un objet compatible FilmDetailModal quand l'utilisateur n'a pas vu le film */
function toFeedModalFilm(group, ratingScale, myFilm) {
  if (myFilm) return myFilm;

  const { film, entries = [], posters = [], latest } = group;
  const rated = entries.filter(hasRating);
  const avgRatio = rated.length
    ? rated.reduce((sum, entry) => sum + entry.rating / entry.scale, 0) / rated.length
    : null;
  const numericNote = avgRatio !== null ? Math.round(avgRatio * ratingScale * 10) / 10 : '';
  const firstCommentEntry = entries.find((entry) => entry.comment);

  return {
    titre: film?.title || 'Film sans titre',
    affiche: posters[0] || null,
    tmdbId: film?.tmdbId || null,
    note: numericNote !== '' ? String(numericNote) : '',
    coupDeCoeur: entries.some((entry) => entry.heart),
    commentaire: firstCommentEntry?.comment || '',
    date: latest || '',
    genre: film?.genre || '',
    _fromFeed: true,
    _isMine: false,
  };
}

/* ─── Billet ──────────────────────────────────────────────────────── */
/* Avatar sur pastille pleine, pour rester lisible */
function Badge({ name, url, size }) {
  return (
    <span
      className="flex items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        background: 'color-mix(in srgb, var(--theme-accent) 28%, var(--theme-surface))',
        boxShadow: '0 0 0 2px var(--theme-surface), 0 1px 5px rgba(0,0,0,.3)',
      }}
    >
      <FriendAvatar name={name} url={url} size={size - 2} />
    </span>
  );
}

function Ticket({ group, userName, userAvatar, ratingScale, onReact, myFilm, onOpenFilm }) {
  const { entries, film } = group;
  const mineOnly = entries.every((entry) => entry.who === 'me');
  const seenByMe = entries.some((entry) => entry.who === 'me');
  const rated = entries.filter(hasRating);
  const score = rated.length
    ? formatScore(rated.reduce((sum, entry) => sum + entry.rating / entry.scale, 0) / rated.length, ratingScale)
    : null;
  const reviews = entries.length > 1 ? entries : entries.filter((entry) => entry.comment);
  const fromOthers = (kind) => (group.reactions?.[kind] || []).filter((reactor) => !reactor.mine);
  const wishers = fromOthers('watch');
  const modalFilm = toFeedModalFilm(group, ratingScale, myFilm);

  return (
    <>
      {/* Le bandeau remplace l’ombre grise du crénelage par une profondeur maîtrisée */}
      <div className="relative">
        <span
          aria-hidden="true"
          className="absolute bottom-0 h-[5px]"
          style={{ left: NOTCH, right: NOTCH, background: HOLE_DEPTH }}
        />
        <Poster key={group.posters.join('|')} posters={group.posters} tmdbId={film.tmdbId} title={film.title} />
        {onOpenFilm && (
          <button
            type="button"
            aria-label={`Ouvrir la fiche de ${film.title}`}
            aria-haspopup="dialog"
            onClick={() => onOpenFilm(modalFilm)}
            className="absolute inset-0 z-10 rounded-t-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-accent)]"
          />
        )}
      </div>

      <div
        className="relative -mt-px rounded-b-xl bg-[var(--theme-surface)] px-3 pb-3 pt-3.5 text-left"
        style={STUB_STYLE}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="flex">
            {entries.map((entry, index) => {
              const { key, name, url } = person(entry, userName, userAvatar);
              return (
                <span key={key} style={{ marginLeft: index ? -7 : 0 }}>
                  <Badge name={name} url={url} size={mineOnly ? 26 : 32} />
                </span>
              );
            })}
          </span>
          <span className={`flex items-center gap-1 font-galinoy italic leading-none text-[var(--theme-accent)] ${mineOnly ? 'text-[22px]' : 'text-[32px]'}`}>
            {score}
            {entries.some((entry) => entry.heart) && <Heart size={mineOnly ? 13 : 16} fill="currentColor" aria-label="Coup de cœur" />}
          </span>
        </div>

        <h3 className="mt-2 break-words font-outfit text-[13px] font-bold leading-snug text-[var(--theme-text)]">{film.title}</h3>
        <p className="font-outfit text-[11px] text-[var(--theme-text-secondary)]">
          {whoLabel(entries)}{group.latest && ` · ${formatWatched(group.latest)}`}
        </p>

        {/* Tampon dans le talon : ne masque jamais l’affiche ni son titre */}
        {wishers.length > 0 && (
          <p
            className="mt-2 inline-flex max-w-full -rotate-3 items-center gap-1.5 rounded-lg border-2 border-[var(--theme-accent)] px-2 py-1 font-outfit text-[11px] font-bold leading-tight text-[var(--theme-accent)]"
          >
            <PopcornIcon size={14} className="shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">{joinNames(wishers.map(reactorName))} {wishers.length > 1 ? 'veulent' : 'veut'} le voir</span>
          </p>
        )}

        {reviews.map((entry) => (
          <div key={entry.id} className="mt-2 font-outfit text-[12px] leading-snug text-[var(--theme-text)]">
            <p>
              <strong>{entry.who === 'me' ? 'Toi' : entry.name}</strong>{' '}
              <span className="font-semibold text-[var(--theme-accent)]">
                {hasRating(entry) ? `${String(entry.rating).replace('.', ',')}/${entry.scale}` : 'vu, sans note'}
              </span>
            </p>
            {entry.comment && <p className="whitespace-pre-line break-words">{entry.comment}</p>}
          </div>
        ))}

        {!seenByMe && <p className="mt-2 font-galinoy text-[19px] italic text-[var(--theme-accent)]">Et toi ?</p>}

        {['like', 'dislike'].map((kind) => {
          const list = fromOthers(kind);
          if (!list.length) return null;
          const { Icon } = REACTIONS.find((reaction) => reaction.kind === kind);
          return (
            <p key={kind} className="mt-2 flex items-start gap-1.5 font-outfit text-[11px] leading-snug text-[var(--theme-text-secondary)]">
              <Icon size={13} className="mt-px shrink-0" aria-hidden="true" />
              <span>{reactionSentence(kind, list)}</span>
            </p>
          );
        })}

        {!mineOnly && (
          <div role="group" aria-label={`Réagir à ${film.title}`} className="mt-2.5 flex gap-1">
            {REACTIONS.map(({ kind, Icon, fillable, label }) => {
              const list = group.reactions?.[kind] || [];
              const mine = list.some((reactor) => reactor.mine);
              return (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={mine}
                  aria-label={list.length ? `${label} (${list.map(reactorName).join(', ')})` : label}
                  title={label}
                  onClick={() => onReact(group, kind, !mine)}
                  className="flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1 rounded-full border font-outfit text-[12px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
                  style={{
                    color: mine ? 'var(--theme-accent)' : 'var(--theme-text-secondary)',
                    borderColor: mine ? 'var(--theme-accent)' : 'var(--theme-border)',
                  }}
                >
                  <Icon size={17} fill={mine && fillable ? 'currentColor' : 'none'} aria-hidden="true" />
                  {list.length > 0 && <span>{list.length}</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

const widthOf = (group) => {
  if (group.entries.every((entry) => entry.who === 'me')) return MINE_WIDTHS[hash(group.key) % MINE_WIDTHS.length];
  const length = group.entries.reduce((sum, entry) => sum + (entry.comment?.length || 0), 0);
  return FRIEND_WIDTHS[length > 120 ? 'long' : length > 30 ? 'medium' : 'short'];
};

/* ─── Pastille « Mes envies » ─────────────────────────────────────── */
/* Rendue dans <body> en position fixe : reste en place quel que soit le conteneur qui défile.
   Le repère invisible, resté dans le fil, fournit la hauteur de l’en-tête et les couleurs du thème. */
function FloatingWishes({ count, active, onToggle }) {
  const probeRef = useRef(null);
  const [look, setLook] = useState(null); // null = masquée

  useEffect(() => {
    const probe = probeRef.current;
    const feed = probe.parentElement;
    // Masquée dès que le fil n’est plus à l’écran (autre onglet gardé en mémoire, par exemple)
    const observer = new IntersectionObserver(([record]) => {
      if (!record.isIntersecting) {
        setLook(null);
        return;
      }
      const css = getComputedStyle(probe);
      setLook({
        top: probe.offsetHeight,
        color: css.color,
        backgroundColor: css.backgroundColor,
        borderColor: css.borderTopColor,
        accent: css.outlineColor,
      });
    });
    observer.observe(feed);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <span
        ref={probeRef}
        aria-hidden="true"
        className="pointer-events-none invisible absolute border"
        style={{
          height: 'calc(var(--header-page-offset, calc(var(--header-total-height, 96px) - 44px)) + 2.5rem)',
          color: 'var(--theme-text)',
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-border)',
          outlineColor: 'var(--theme-accent)',
          boxSizing: 'border-box',
        }}
      />
      {look && createPortal(
        <button
          type="button"
          data-no-swipe
          aria-pressed={active}
          onClick={onToggle}
          className="fixed right-3 z-30 flex h-11 items-center gap-2 rounded-full border px-4 font-outfit text-[12px] font-semibold shadow-lg"
          style={{ top: look.top, color: look.color, backgroundColor: look.backgroundColor, borderColor: look.borderColor }}
        >
          <PopcornIcon size={16} style={{ color: look.accent }} aria-hidden="true" />
          {active ? 'Tout le fil' : `Mes envies (${count})`}
        </button>,
        document.body,
      )}
    </>
  );
}

/* ─── Panneau ─────────────────────────────────────────────────────── */
export function FeedWall({ groups, userName, userAvatar, ratingScale, onReact, historyData, onOpenFilm }) {
  const [onlyWishes, setOnlyWishes] = useState(false);
  const wishes = groups.filter((group) => group.reactions?.watch?.some((reactor) => reactor.mine));
  const filtering = onlyWishes && wishes.length > 0;
  const visible = filtering ? wishes : groups; // déjà triés du plus récent au plus ancien
  const { boardRef, register, positions, height } = useFreeBoard(visible.map((group) => group.key));

  // -mx-4 annule la marge de la page ; px-1.5 laisse la place aux coins inclinés
  return (
    <div className="-mx-4 overflow-x-clip px-1.5">
      {wishes.length > 0 && (
        <FloatingWishes count={wishes.length} active={filtering} onToggle={() => setOnlyWishes(!filtering)} />
      )}

      <div ref={boardRef} className="relative" style={{ height }}>
        {visible.map((group) => {
          const seed = hash(group.key);
          const position = positions[group.key];
          const tilt = TILTS[seed % TILTS.length];
          return (
            <article
              key={group.key}
              ref={register(group.key)}
              className="absolute"
              style={{
                width: `${widthOf(group) * 100}%`,
                left: position?.left || 0,
                top: position?.top || 0,
                visibility: position ? 'visible' : 'hidden',
                transform: `rotate(${tilt}deg)`,
              }}
            >
              {/* L’ombre suit la découpe du billet */}
              <div className="ticket-shadow">
                <Ticket group={group} userName={userName} userAvatar={userAvatar} ratingScale={ratingScale} onReact={onReact} myFilm={findMyFilm(historyData, group.film)} onOpenFilm={onOpenFilm} />
              </div>
              {seed % 2 === 0 && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-2 left-1/2 h-4 w-14 -translate-x-1/2"
                  style={{ background: 'color-mix(in srgb, #e9d28a 75%, transparent)', rotate: `${tilt * -3}deg` }}
                />
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

/* ─── Skeleton ────────────────────────────────────────────────────── */
export function FeedSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Chargement du fil d’actualité…</span>
      <div aria-hidden="true" className="flex items-start gap-2.5">
        {[50, 46].map((width) => (
          <div key={width} className="space-y-5" style={{ flex: `${width} 1 0%` }}>
            {[0, 1].map((i) => <Skeleton key={i} className="aspect-[2/3] w-full rounded-xl" />)}
          </div>
        ))}
      </div>
    </div>
  );
}