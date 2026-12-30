import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Check, Copy, Film, Newspaper, Share2, UserPlus, Users, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { CompareView } from '../components/CompareView';
import { FeedGroup, FeedSkeleton } from '../components/FeedPost';
import { ModalShell } from '../components/ModalShell';
import { buildFeedGroups, withReaction } from '../communityStats';
import { EmptyState, FriendAvatar, Skeleton } from '../components/communityUi';
import {
  addFriendByCode,
  getFeed,
  getMyCommunityProfile,
  listFriends,
  previewFriendByCode,
  reactToActivities,
  removeFriend,
  syncActivity,
} from '../communityApi';

/* ─── Styles partagés ─────────────────────────────────────────────── */
const ACTION_STYLE = {
  background: 'var(--theme-accent)',
  color: 'var(--theme-action-ink)',
};

const normalizeFriendCode = (value) => String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const formatFriendCode = (value) => {
  const code = normalizeFriendCode(value);
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : String(value || '').toUpperCase();
};

const PAGE_CSS = `
  @keyframes ge-shimmer {
    0%   { background-position: 200% 0; }
    100% { background-position: -200% 0; }
  }
  .ge-skeleton {
    background: linear-gradient(
      90deg,
      color-mix(in srgb, var(--theme-text) 7%, transparent) 25%,
      color-mix(in srgb, var(--theme-text) 15%, transparent) 50%,
      color-mix(in srgb, var(--theme-text) 7%, transparent) 75%
    );
    background-size: 200% 100%;
    animation: ge-shimmer 1.5s ease-in-out infinite;
  }
  @keyframes ge-slide-from-right {
    from { opacity: 0; transform: translateX(32px); }
    to   { opacity: 1; transform: none; }
  }
  @keyframes ge-slide-from-left {
    from { opacity: 0; transform: translateX(-32px); }
    to   { opacity: 1; transform: none; }
  }
  .ge-slide-from-right { animation: ge-slide-from-right 300ms cubic-bezier(0.22, 1, 0.36, 1) both; }
  .ge-slide-from-left  { animation: ge-slide-from-left 300ms cubic-bezier(0.22, 1, 0.36, 1) both; }
  .ge-community-main { padding-top: calc(var(--header-page-offset, calc(var(--header-total-height, 96px) - 44px)) + 0.75rem); }

  @media (prefers-reduced-motion: reduce) {
    .ge-skeleton, .ge-slide-from-right, .ge-slide-from-left { animation: none; }
  }
`;

const SUB_TABS = [
  { id: 'activity', label: 'Fil', Icon: Newspaper },
  { id: 'compare', label: 'Comparer', Icon: ArrowLeftRight },
];
const SWIPE_MIN_DISTANCE = 60;
const SectionLabel = ({ children, className = 'ml-5' }) => (
  <h3 className={`font-outfit text-[12px] font-semibold text-[var(--theme-text-secondary)] mb-3 ${className}`}>
    {children}
  </h3>
);

function ShareSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <span className="sr-only">Chargement…</span>
      <div aria-hidden="true" className="space-y-3 rounded-[20px] border border-[var(--theme-border)] bg-[var(--theme-bg)] p-5">
        <Skeleton className="mx-auto h-9 w-48 rounded-xl" />
        <Skeleton className="mx-auto h-3 w-40 rounded-full" />
        <div className="flex justify-center gap-2 pt-2">
          <Skeleton className="h-11 w-24 rounded-full" />
          <Skeleton className="h-11 w-28 rounded-full" />
        </div>
      </div>
      <div aria-hidden="true" className="flex gap-2">
        <Skeleton className="h-12 flex-1 rounded-2xl" />
        <Skeleton className="h-12 w-28 rounded-2xl" />
      </div>
      <div aria-hidden="true" className="space-y-3">
        {[0, 1].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-1/2 rounded-full" />
              <Skeleton className="h-3 w-2/3 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Éléments d'interface ────────────────────────────────────────── */
function ProfileButton({ name, url, onClick, compact = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Ouvrir ma fiche communauté et mon code QR"
      aria-haspopup="dialog"
      className={`relative flex items-center justify-center rounded-full active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)] ${compact ? 'h-[34px] w-[34px]' : 'h-11 w-11'}`}
    >
      <span className={`rounded-full ${compact ? 'ring-1' : 'ring-2'} ring-[var(--theme-accent)]`}>
        <FriendAvatar name={name} url={url} size={compact ? 27 : 34} />
      </span>
      <span
        aria-hidden="true"
        className={`absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full ${compact ? 'h-[14px] w-[14px]' : 'h-[18px] w-[18px]'}`}
        style={{ background: 'var(--theme-accent)', color: 'var(--theme-bg)' }}
      >
        <UserPlus size={compact ? 8 : 10} strokeWidth={2.5} />
      </span>
    </button>
  );
}

function CommunityHeaderActions({ activeSubTab, onSelectSubTab, onOpenShare, userName, userAvatar }) {
  const handleKeys = (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const index = SUB_TABS.findIndex((tab) => tab.id === activeSubTab);
    const next = SUB_TABS[index + (event.key === 'ArrowRight' ? 1 : -1)];
    if (next) {
      onSelectSubTab(next.id);
      requestAnimationFrame(() => document.getElementById(`community-tab-${next.id}`)?.focus());
    }
  };

  return (
    <div className="flex h-[34px] items-center gap-1.5">
      <div
        role="tablist"
        aria-label="Sections de la communauté"
        onKeyDown={handleKeys}
        className="flex h-[34px] items-center rounded-full border p-px backdrop-blur-md"
        style={{
          background: 'color-mix(in srgb, var(--theme-surface) 80%, transparent)',
          borderColor: 'var(--theme-border)',
          color: 'var(--theme-text)',
        }}
      >
        {SUB_TABS.map(({ id, label, Icon }) => {
          const isActive = activeSubTab === id;
          return (
            <button
              key={id}
              id={`community-tab-${id}`}
              type="button"
              role="tab"
              aria-label={label}
              title={label}
              aria-selected={isActive}
              aria-controls={`community-panel-${id}`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onSelectSubTab(id)}
              className="relative flex h-[30px] w-[30px] items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
              style={{
                background: isActive ? 'var(--theme-accent-muted)' : 'transparent',
                color: isActive ? 'var(--theme-accent)' : 'var(--theme-text-secondary)',
              }}
            >
              <Icon size={15} aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <ProfileButton name={userName} url={userAvatar} onClick={onOpenShare} compact />
    </div>
  );
}

/* ─── Pop-up de partage : mon code, ajout, liste d'amis ───────────── */
function ShareModal({
  onClose, status, loadError, onRetry, me, friends,
  codeInput, onCodeChange, adding, previewing, friendPreview, previewedCode,
  onPreview, onConfirmAdd, feedback, onRemove,
}) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const triggerRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const inviteUrl = useMemo(() => {
    if (!me || typeof window === 'undefined') return '';
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('friend', String(me.friendCode).replace(/[^A-Z0-9]/gi, ''));
    return url.toString();
  }, [me]);

  useEffect(() => {
    triggerRef.current = document.activeElement;
    const focusFrame = requestAnimationFrame(() => closeRef.current?.focus());
    const handleKeys = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = dialogRef.current?.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeys);
    return () => {
      cancelAnimationFrame(focusFrame);
      document.removeEventListener('keydown', handleKeys);
      triggerRef.current?.focus?.();
    };
  }, [onClose]);

  const copyCode = async () => {
    if (!me) return;
    try {
      await navigator.clipboard.writeText(me.friendCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* presse-papiers indisponible */
    }
  };

  const shareCode = async () => {
    if (!me) return;
    try {
      await navigator.share({ title: 'Grand Écran', text: `Ajoute-moi sur Grand Écran ! Mon code ami : ${me.friendCode}`, url: inviteUrl });
    } catch {
      /* partage annulé */
    }
  };

  const outlineButton =
    'flex min-h-11 items-center gap-2 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] px-4 font-outfit text-[12px] font-semibold active:scale-[0.98] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]';

  return (
    <ModalShell onClose={onClose} closeOnEscape={false} panelRef={dialogRef} labelledBy="share-dialog-title" panelClassName="max-w-md p-6 sm:p-8">
        <div className="mb-6 flex items-start justify-between">
          <div className="text-left">
            <h3 id="share-dialog-title" className="font-outfit text-xl font-bold text-[var(--theme-text)]">Mes amis</h3>
            <p className="mt-1 font-outfit text-[12px] font-medium text-[var(--theme-text-secondary)]">
              Code & invitations
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre"
            className="flex h-11 w-11 items-center justify-center rounded-full opacity-50 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
          >
            <X size={18} />
          </button>
        </div>

        {status === 'loading' && <ShareSkeleton />}

        {status === 'error' && (
          <div className="text-center" role="alert">
            <p className="mb-4 font-outfit text-[13px] text-red-500">{loadError}</p>
            <button
              type="button"
              onClick={onRetry}
              className="min-h-11 rounded-lg border-2 border-transparent px-5 font-outfit text-[12px] font-semibold active:scale-[0.98] transition-transform"
              style={ACTION_STYLE}
            >
              Réessayer
            </button>
          </div>
        )}

        {status === 'ready' && me && (
          <div className="space-y-6">
            {/* MON CODE */}
            <div>
              <SectionLabel className="ml-1">Mon code ami</SectionLabel>
              <div className="rounded-[20px] border border-[var(--theme-border)] bg-[var(--theme-bg)] p-5">
                <p
                  className="select-all text-center font-outfit text-[22px] tracking-[0.12em]"
                  style={{ color: 'var(--theme-accent)' }}
                >
                  {me.friendCode}
                </p>
                <p className="mt-1 text-center font-outfit text-[11px] text-[var(--theme-text-secondary)]">
                  Donne ce code à tes amis pour qu’ils t’ajoutent.
                </p>
                <div className="mx-auto mt-4 w-fit rounded-2xl bg-white p-3 shadow-sm" aria-label="QR code d’invitation">
                  <QRCodeSVG value={inviteUrl} size={144} level="M" title={`Invitation à rejoindre ${me.displayName || 'un ami'} sur Grand Écran`} />
                </div>
                <p className="mt-2 text-center font-outfit text-[10px] text-[var(--theme-text-secondary)]">À scanner pour ouvrir l’invitation</p>
                <div className="mt-4 flex justify-center gap-2">
                  <button type="button" onClick={copyCode} className={outlineButton}>
                    {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                    {copied ? 'Copié' : 'Copier'}
                  </button>
                  {canShare && (
                    <button type="button" onClick={shareCode} className={outlineButton}>
                      <Share2 size={14} aria-hidden="true" />
                      Partager
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* AJOUTER UN AMI */}
            <div>
              <SectionLabel className="ml-1">Ajouter un ami</SectionLabel>
              <form onSubmit={onPreview} className="flex gap-2">
                <input
                  value={codeInput}
                  onChange={(e) => onCodeChange(e.target.value.toUpperCase())}
                  placeholder="XXXX-XXXX"
                  maxLength={9}
                  autoCapitalize="characters"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  disabled={adding}
                  aria-label="Code ami"
                  className="min-h-12 min-w-0 flex-1 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-4 text-center font-mono text-sm font-semibold tracking-[0.2em] text-[var(--theme-text)] outline-none focus:border-[var(--theme-accent)] focus:ring-2 focus:ring-[var(--theme-accent)]/30"
                />
                <button
                  type="submit"
                  disabled={previewing || adding || codeInput.replace(/[^A-Z0-9]/gi, '').length !== 8}
                  className="flex min-h-12 items-center gap-2 rounded-lg border-2 border-transparent px-4 font-outfit text-[12px] font-semibold active:scale-[0.98] transition-transform disabled:opacity-40"
                  style={ACTION_STYLE}
                >
                  <UserPlus size={14} aria-hidden="true" />
                  {previewing ? '…' : 'Vérifier'}
                </button>
              </form>
              {friendPreview && previewedCode === codeInput.replace(/[^A-Z0-9]/gi, '') && (
                <div className="mt-3 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg)] p-4">
                  <div className="flex items-center gap-3">
                    <FriendAvatar name={friendPreview.friend.displayName} url={friendPreview.friend.avatarUrl} size={44} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-outfit text-[14px] font-bold text-[var(--theme-text)]">{friendPreview.friend.displayName || 'Cinéphile'}</p>
                      <p className="font-outfit text-[10px] text-[var(--theme-text-secondary)]">Code {friendPreview.friend.friendCode}</p>
                    </div>
                    <Check size={17} className="text-emerald-500" aria-hidden="true" />
                  </div>
                  {friendPreview.alreadyFriends ? (
                    <p className="mt-3 text-center font-outfit text-[11px] text-[var(--theme-text-secondary)]">Cette personne est déjà dans ta liste d’amis.</p>
                  ) : (
                    <button type="button" onClick={onConfirmAdd} disabled={adding} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border-2 border-transparent px-4 font-outfit text-[12px] font-semibold active:scale-[0.98] transition-transform disabled:opacity-50" style={ACTION_STYLE}>
                      <UserPlus size={14} aria-hidden="true" /> {adding ? 'Ajout…' : 'Confirmer l’ajout'}
                    </button>
                  )}
                </div>
              )}
              {feedback && (
                <p
                  role={feedback.type === 'error' ? 'alert' : 'status'}
                  className={`mt-3 rounded-2xl px-4 py-3 text-center font-outfit text-[12px] ${
                    feedback.type === 'error' ? 'bg-red-500/10 text-red-500' : 'bg-emerald-500/10 text-emerald-600'
                  }`}
                >
                  {feedback.text}
                </p>
              )}
            </div>

            {/* LISTE D'AMIS */}
            <div>
              <SectionLabel className="ml-1">Amis ({friends.length})</SectionLabel>
              {friends.length === 0 ? (
                <p className="rounded-[20px] border border-[var(--theme-border)] bg-[var(--theme-bg)] p-5 text-center font-outfit text-[13px] text-[var(--theme-text-secondary)]">
                  Aucun ami pour l’instant.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--theme-border)] overflow-hidden rounded-[20px] border border-[var(--theme-border)] bg-[var(--theme-bg)]">
                  {friends.map((friend) => (
                    <li key={friend.friendCode} className="flex min-h-[64px] items-center gap-3 px-4 py-3">
                      <FriendAvatar name={friend.displayName} url={friend.avatarUrl} />
                      <div className="min-w-0 flex-1 text-left">
                        <p className="truncate font-outfit text-[14px] font-bold text-[var(--theme-text)]">
                          {friend.displayName || 'Cinéphile'}
                        </p>
                        <p className="font-outfit text-[11px] leading-tight text-[var(--theme-text-secondary)]">
                          Ami depuis le{' '}
                          {new Date(friend.since).toLocaleDateString('fr-FR', {
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                          })}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemove(friend)}
                        aria-label={`Retirer ${friend.displayName || 'cet ami'}`}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full opacity-30 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
                      >
                        <X size={18} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
    </ModalShell>
  );
}

/* ─── Page ────────────────────────────────────────────────────────── */
export function Community({ userName, userAvatar, historyData, ratingScale, inviteCode = '', onInviteConsumed, onHeaderTitle, onHeaderRight }) {
  const [activeSubTab, setActiveSubTab] = useState('activity'); // activity | compare
  const [slideDir, setSlideDir] = useState(null); // null | 'left' | 'right'
  const swipeRef = useRef(null);
  const [showShare, setShowShare] = useState(false);
  const [me, setMe] = useState(null);
  const [friends, setFriends] = useState([]);
  const [feed, setFeed] = useState(null); // null = chargement
  const [myReactions, setMyReactions] = useState([]);
  const [feedError, setFeedError] = useState(false);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [loadError, setLoadError] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [adding, setAdding] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [friendPreview, setFriendPreview] = useState(null);
  const [previewedCode, setPreviewedCode] = useState('');
  const [pendingInviteCode, setPendingInviteCode] = useState('');
  const [feedback, setFeedback] = useState(null); // { type: 'ok' | 'error', text }
  const previewRequestRef = useRef(0);

  const closeShare = useCallback(() => {
    previewRequestRef.current += 1;
    setShowShare(false);
    setPendingInviteCode('');
    setPreviewing(false);
    setFriendPreview(null);
    setPreviewedCode('');
  }, []);
  const groups = useMemo(
    () => buildFeedGroups({ items: feed || [], historyData, ratingScale, myReactions }),
    [feed, historyData, ratingScale, myReactions]
  );

  const openShare = useCallback(() => {
    setFeedback(null);
    setFriendPreview(null);
    setPreviewedCode('');
    setShowShare(true);
  }, []);

  useEffect(() => {
    if (!inviteCode) return;
    const normalized = normalizeFriendCode(inviteCode);
    setCodeInput(formatFriendCode(inviteCode));
    setFriendPreview(null);
    setPreviewedCode('');
    setFeedback(null);
    setPendingInviteCode(normalized.length === 8 ? normalized : '');
    setShowShare(true);
    onInviteConsumed?.();
  }, [inviteCode, onInviteConsumed]);

  const loadFeed = useCallback(async () => {
    setFeedError(false);
    try {
      const { items, myReactions: received } = await getFeed();
      setFeed(items);
      setMyReactions(received || []);
    } catch (err) {
      console.error('Erreur fil d’actualité :', err);
      setFeed([]);
      setFeedError(true);
    }
  }, []);

  /* Réaction sur un post : appliquée à chaque séance d'ami du post (affichage immédiat, puis serveur) */
  const handleReact = useCallback(async (group, kind, active) => {
    const ids = new Set(group.activityIds);
    if (ids.size === 0) return;
    setFeed((current) =>
      current
        ? current.map((item) =>
            ids.has(item.id) ? { ...item, reactions: withReaction(item.reactions, kind, active) } : item
          )
        : current
    );
    try {
      await reactToActivities([...ids], kind, active);
    } catch (err) {
      console.error('Réaction impossible :', err);
      void loadFeed();
    }
  }, [loadFeed]);

  const load = useCallback(async () => {
    setStatus((current) => (current === 'ready' ? current : 'loading'));
    setLoadError('');
    try {
      const [{ profile }, { friends: list }] = await Promise.all([
        // Synchronise le pseudo et l'avatar choisis dans Profil vers le profil partagé
        getMyCommunityProfile({
          displayName: userName || undefined,
          avatarUrl: userAvatar || undefined,
        }),
        listFriends(),
      ]);
      setMe(profile);
      setFriends(list);
      setStatus('ready');
    } catch (err) {
      console.error('Erreur communauté :', err);
      setLoadError(err.message || 'Impossible de charger la communauté.');
      setStatus('error');
    }
  }, [userName, userAvatar]);

  useEffect(() => {
    void load();
  }, [load]);

  /* Profil prêt : j'envoie mes dernières séances, puis je charge le fil */
  useEffect(() => {
    if (status !== 'ready') return undefined;
    let cancelled = false;
    (async () => {
      try {
        await syncActivity(historyData, ratingScale);
      } catch (err) {
        console.warn('Synchronisation des séances impossible :', err);
      }
      if (!cancelled) await loadFeed();
    })();
    return () => {
      cancelled = true;
    };
  }, [status, historyData, ratingScale, loadFeed]);

  const handleCodeChange = (value) => {
    previewRequestRef.current += 1;
    setCodeInput(value);
    setFriendPreview(null);
    setPreviewedCode('');
    setPendingInviteCode('');
    setPreviewing(false);
    setFeedback(null);
  };

  const handlePreview = async (event) => {
    event.preventDefault();
    const code = normalizeFriendCode(codeInput);
    if (code.length !== 8 || previewing || adding) return;
    setPendingInviteCode('');
    setPreviewing(true);
    setFeedback(null);
    setFriendPreview(null);
    const requestId = ++previewRequestRef.current;
    try {
      const result = await previewFriendByCode(code);
      if (requestId !== previewRequestRef.current) return;
      setFriendPreview(result);
      setPreviewedCode(code);
      if (result.alreadyFriends) setFeedback({ type: 'ok', text: 'Cette personne est déjà dans ta liste d’amis.' });
    } catch (err) {
      if (requestId === previewRequestRef.current) setFeedback({ type: 'error', text: err.message || 'Impossible de vérifier ce code.' });
    } finally {
      if (requestId === previewRequestRef.current) setPreviewing(false);
    }
  };

  const handleConfirmAdd = async () => {
    if (!friendPreview || previewedCode !== normalizeFriendCode(codeInput) || adding) return;
    previewRequestRef.current += 1;
    setAdding(true);
    setFeedback(null);
    try {
      const { friend, alreadyFriends } = await addFriendByCode(previewedCode);
      const name = friend.displayName || 'Cet ami';
      setFeedback({ type: 'ok', text: alreadyFriends ? `${name} est déjà dans ta liste.` : `${name} a été ajouté !` });
      setCodeInput('');
      setFriendPreview(null);
      setPreviewedCode('');
      setPendingInviteCode('');
      const { friends: list } = await listFriends();
      setFriends(list);
      void loadFeed();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Impossible d’ajouter cet ami.' });
    } finally {
      setAdding(false);
    }
  };

  useEffect(() => {
    if (!pendingInviteCode || status !== 'ready' || !showShare) return undefined;
    let active = true;
    const requestId = ++previewRequestRef.current;
    setPreviewing(true);
    setFriendPreview(null);
    setPreviewedCode('');
    setFeedback(null);
    previewFriendByCode(pendingInviteCode)
      .then((result) => {
        if (!active || requestId !== previewRequestRef.current) return;
        setFriendPreview(result);
        setPreviewedCode(pendingInviteCode);
        if (result.alreadyFriends) setFeedback({ type: 'ok', text: 'Cette personne est déjà dans ta liste d’amis.' });
      })
      .catch((err) => {
        if (active && requestId === previewRequestRef.current) setFeedback({ type: 'error', text: err.message || 'Impossible de vérifier ce code.' });
      })
      .finally(() => {
        if (active && requestId === previewRequestRef.current) setPreviewing(false);
      });
    return () => { active = false; };
  }, [pendingInviteCode, status, showShare]);

  const handleRemove = async (friend) => {
    if (!window.confirm(`Retirer ${friend.displayName || 'cet ami'} de ta liste ?`)) return;
    try {
      await removeFriend(friend.friendCode);
      setFriends((current) => current.filter((f) => f.friendCode !== friend.friendCode));
      void loadFeed();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Impossible de retirer cet ami.' });
    }
  };

  /* ─── Contenu de l'onglet « Activité » ─── */
  const renderActivity = () => {
    if (status === 'loading') return <FeedSkeleton />;

    if (status === 'error') {
      return (
        <div className="rounded-[20px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 text-center" role="alert">
          <p className="mb-4 font-outfit text-[13px] text-red-500">{loadError}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="min-h-11 rounded-full border-2 border-transparent px-5 font-outfit text-[10px] font-black uppercase tracking-widest active:scale-95 transition-transform"
            style={ACTION_STYLE}
          >
            Réessayer
          </button>
        </div>
      );
    }

    if (friends.length === 0) {
      return (
        <EmptyState
          icon={Users}
          title="Pas encore d’amis"
          text="Ajoute tes amis avec leur code pour suivre ce qu’ils regardent."
          action={
            <button
              type="button"
              onClick={openShare}
              className="mt-6 flex min-h-12 items-center gap-2 rounded-full border-2 border-transparent px-6 font-outfit text-[10px] font-black uppercase tracking-widest active:scale-95 transition-transform"
              style={ACTION_STYLE}
            >
              <UserPlus size={14} aria-hidden="true" />
              Ajouter un ami
            </button>
          }
        />
      );
    }

    if (feed === null) return <FeedSkeleton />;

    if (groups.length === 0) {
      return feedError ? (
        <p
          role="alert"
          className="rounded-[20px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 text-center font-outfit text-[13px] text-red-500"
        >
          Impossible de charger le fil d’actualité.
        </p>
      ) : (
        <EmptyState
          icon={Film}
          title="Rien pour l’instant"
          text="Les séances notées par toi et tes amis apparaîtront ici."
        />
      );
    }

    return (
      <>
        {feedError && (
          <p role="alert" className="mb-3 rounded-2xl bg-red-500/10 px-4 py-3 text-center font-outfit text-[12px] text-red-500">
            Impossible de charger l’activité de tes amis.
          </p>
        )}
        <ul className="-mx-4">
          {groups.map((group) => (
            <FeedGroup
              key={group.key}
              group={group}
              userName={userName}
              userAvatar={userAvatar}
              ratingScale={ratingScale}
              onReact={handleReact}
            />
          ))}
        </ul>
      </>
    );
  };

  /* ─── Navigation entre vues : onglets, clavier et balayage ─── */
  const selectSubTab = useCallback((id, { focus = false } = {}) => {
    if (id === activeSubTab) return;
    const from = SUB_TABS.findIndex((tab) => tab.id === activeSubTab);
    const to = SUB_TABS.findIndex((tab) => tab.id === id);
    setSlideDir(to > from ? 'right' : 'left');
    setActiveSubTab(id);
    if (focus) requestAnimationFrame(() => document.getElementById(`community-tab-${id}`)?.focus());
  }, [activeSubTab]);

  const shiftSubTab = (step, options) => {
    const index = SUB_TABS.findIndex((tab) => tab.id === activeSubTab);
    const next = SUB_TABS[index + step];
    if (next) selectSubTab(next.id, options);
  };

useEffect(() => {
  const frame = requestAnimationFrame(() => {
    onHeaderTitle?.(activeSubTab === 'compare' ? 'Comparaison' : 'Fil d\'actu');
  });
  return () => cancelAnimationFrame(frame);
}, [activeSubTab, onHeaderTitle]);

  useEffect(() => {
    onHeaderRight?.(
      <CommunityHeaderActions
        activeSubTab={activeSubTab}
        onSelectSubTab={selectSubTab}
        onOpenShare={openShare}
        userName={userName}
        userAvatar={userAvatar}
      />
    );
  }, [activeSubTab, onHeaderRight, openShare, selectSubTab, userAvatar, userName]);

  const handleTouchStart = (event) => {
    if (event.touches.length !== 1) {
      swipeRef.current = null;
      return;
    }
    if (event.target instanceof Element && event.target.closest('[data-no-swipe]')) {
      swipeRef.current = null;
      return;
    }
    const touch = event.touches[0];
    swipeRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event) => {
    const start = swipeRef.current;
    swipeRef.current = null;
    if (!start) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    // Geste franchement horizontal uniquement, pour ne pas gêner le défilement vertical
    if (Math.abs(dx) < SWIPE_MIN_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    shiftSubTab(dx < 0 ? 1 : -1);
  };

  return (
    <div className="min-h-screen bg-[var(--theme-bg)] font-outfit pb-12 relative">
      <style>{PAGE_CSS}</style>
      <h1 className="sr-only">Amis</h1>
      <main
        className="ge-community-main px-4"
        style={{
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 3rem)',
          minHeight: '70dvh',
          touchAction: 'pan-y',
        }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => { swipeRef.current = null; }}
      >
        <div
          key={activeSubTab}
          role="tabpanel"
          id={`community-panel-${activeSubTab}`}
          aria-labelledby={`community-tab-${activeSubTab}`}
          className={slideDir === 'right' ? 'ge-slide-from-right' : slideDir === 'left' ? 'ge-slide-from-left' : ''}
        >
          {activeSubTab === 'activity' || status !== 'ready' ? (
            renderActivity()
          ) : (
            <CompareView
              friends={friends}
              userName={userName}
              userAvatar={userAvatar}
              historyData={historyData}
              ratingScale={ratingScale}
              onOpenShare={openShare}
            />
          )}
        </div>
      </main>

      {showShare && (
        <ShareModal
          onClose={closeShare}
          status={status}
          loadError={loadError}
          onRetry={() => void load()}
          me={me}
          friends={friends}
          codeInput={codeInput}
          onCodeChange={handleCodeChange}
          adding={adding}
          previewing={previewing}
          friendPreview={friendPreview}
          previewedCode={previewedCode}
          onPreview={handlePreview}
          onConfirmAdd={handleConfirmAdd}
          feedback={feedback}
          onRemove={handleRemove}
        />
      )}
    </div>
  );
}
