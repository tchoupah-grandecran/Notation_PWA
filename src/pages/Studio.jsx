import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Layers,
  Film,
  Ticket,
  Trophy,
} from 'lucide-react';
import '../Studio.css';

function ToolWorkspace({ tool, pendingFilm, historyData, onBack }) {
  const configs = {
    seance: {
      eyebrow: 'Format 9:16 · Séance',
      title: 'Story Séance',
      description: pendingFilm?.titre
        ? `Préparation de la story pour « ${pendingFilm.titre} »${pendingFilm.date ? ` (${pendingFilm.date})` : ''}.`
        : 'Préparation de la story pour votre prochaine séance.',
      statLabel: 'Film ciblé',
      statValue: pendingFilm?.titre || 'Aucune séance en attente',
    },
    recap: {
      eyebrow: 'Rewind · Mensuel',
      title: "Récap' Mensuel",
      description: 'Assemblage de la fresque narrative et des temps forts du mois.',
      statLabel: 'Séances dans le journal',
      statValue: `${(historyData || []).length} film${(historyData || []).length > 1 ? 's' : ''}`,
    },
    topdown: {
      eyebrow: 'Bilan · Annuel',
      title: 'TOP / DOWN Annuel',
      description: "Sélection de vos meilleurs et de vos pires films de l'année.",
      statLabel: 'Films notés disponibles',
      statValue: `${(historyData || []).filter((f) => f.note).length} film${
        (historyData || []).filter((f) => f.note).length > 1 ? 's' : ''
      }`,
    },
  };

  const current = configs[tool] || configs.seance;

  return (
    <section
      aria-label={current.title}
      className="mx-auto w-full max-w-[820px] space-y-6 px-5 pb-16"
      style={{ paddingTop: 'calc(var(--header-total-height, 96px) + 1.25rem)' }}
    >
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#101013] px-4 py-2 text-xs font-semibold text-[#F4F1EA]/85 transition hover:border-[var(--lab-accent)]/50 hover:text-[var(--lab-accent)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lab-accent)]"
        >
          <ArrowLeft size={14} strokeWidth={2.2} aria-hidden="true" />
          Retour à l’Atelier
        </button>

        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#F4F1EA]/45">
          {current.eyebrow}
        </span>
      </div>

      <div className="rounded-3xl border border-white/[0.08] bg-[#0C0C0F] p-6 shadow-[0_24px_60px_-18px_rgba(0,0,0,0.9)] sm:p-8">
        <h2 className="studio-hub__serif text-4xl leading-[0.95] sm:text-5xl">
          {current.title}
        </h2>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#F4F1EA]/65">
          {current.description}
        </p>

        <div className="mt-6 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#F4F1EA]/40">
            {current.statLabel}
          </p>
          <p className="mt-1 font-outfit text-base font-semibold text-[#F4F1EA]">
            {current.statValue}
          </p>
        </div>
      </div>
    </section>
  );
}

export function Studio({
  onSelectTool,
  activeTool: controlledTool,
  onLock,
  pendingFilm,
  historyData,
  onHeaderRight,
  onHeaderTitle,
}) {
  const [internalTool, setInternalTool] = useState(null);
  const [brokenPosters, setBrokenPosters] = useState(() => new Set());
  const [heroPosterBroken, setHeroPosterBroken] = useState(false);

  const activeTool = controlledTool !== undefined ? controlledTool : internalTool;

  const setTool = (tool) => {
    setInternalTool(tool);
    onSelectTool?.(tool);
  };

  useEffect(() => {
    const titles = {
      seance: 'Story Séance',
      recap: "Récap' Mensuel",
      topdown: 'TOP / DOWN Annuel',
    };
    onHeaderTitle?.(activeTool ? titles[activeTool] || 'Atelier' : 'Atelier');
  }, [activeTool, onHeaderTitle]);

  useEffect(() => {
    if (!onLock || !onHeaderRight) return undefined;

    onHeaderRight(
      <button
        type="button"
        onClick={onLock}
        aria-label="Verrouiller l’Atelier"
        title="Verrouiller l’Atelier"
        className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-[#101013]/90 text-[#F4F1EA]/80 backdrop-blur-md transition-all hover:border-red-400/40 hover:text-red-300 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lab-accent)]"
      >
        <svg
          aria-hidden="true"
          className="h-4 w-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
      </button>
    );

    return () => onHeaderRight(null);
  }, [onLock, onHeaderRight]);

  const getPosterUrl = (url) => {
    if (!url) return '';
    const proxyBase = import.meta.env.DEV ? '/tmdb-proxy' : '/api/proxy-image';
    return `${proxyBase}?url=${encodeURIComponent(url)}`;
  };

  const markPosterBroken = (src) => {
    if (!src) return;
    setBrokenPosters((prev) => {
      if (prev.has(src)) return prev;
      const next = new Set(prev);
      next.add(src);
      return next;
    });
  };

  const posterSrc =
    pendingFilm?.affiche && !heroPosterBroken ? getPosterUrl(pendingFilm.affiche) : null;

  const recentPosters = (historyData || [])
    .filter((f) => f.affiche)
    .map((f) => getPosterUrl(f.affiche))
    .filter((src) => !brokenPosters.has(src))
    .slice(0, 16);

  return (
    <div className="studio-hub animate-in fade-in duration-300">
      <div className="studio-hub__grain" aria-hidden="true" />

      {activeTool ? (
        <main className="studio-hub__inner">
          <ToolWorkspace
            tool={activeTool}
            pendingFilm={pendingFilm}
            historyData={historyData}
            onBack={() => setTool(null)}
          />
        </main>
      ) : (
        <main
          className="studio-hub__inner mx-auto w-full max-w-[820px] space-y-8 px-5 pb-16"
          style={{ paddingTop: 'calc(var(--header-total-height, 96px) + 1.25rem)' }}
        >
          {/* ── 1. ACCÈS RAPIDE : STORY SÉANCE ── */}
          <section aria-labelledby="hub-instant-label">
            <div className="studio-hub__eyebrow">
              <h2 id="hub-instant-label" className="studio-hub__eyebrow-text">
                Accès rapide · Séance
              </h2>
              <span className="studio-hub__eyebrow-rule" aria-hidden="true" />
            </div>

            <button
              type="button"
              onClick={() => setTool('seance')}
              aria-label={
                pendingFilm
                  ? `Créer une story pour ${pendingFilm.titre}`
                  : 'Créer une story de séance'
              }
              className="studio-hub__instant-card group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lab-accent)]"
            >
              <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="studio-hub__pill">
                    <Ticket size={11} strokeWidth={2.75} aria-hidden="true" />
                    Story 9:16
                  </span>
                  {pendingFilm?.date && (
                    <span className="text-[11px] font-medium text-[#F4F1EA]/45">
                      {pendingFilm.date}
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="studio-hub__serif text-3xl leading-[0.98] sm:text-4xl">
                    Story Séance
                  </h3>
                  <p className="mt-1 line-clamp-1 text-xs text-[#F4F1EA]/65 sm:text-sm">
                    {pendingFilm?.titre
                      ? `Annoncer « ${pendingFilm.titre} »`
                      : 'Préparer une carte de séance à partager.'}
                  </p>
                </div>
              </div>

              <div className="relative z-10 flex shrink-0 items-center gap-3">
                {posterSrc && (
                  <div className="h-24 w-16 overflow-hidden rounded-xl border border-white/10 bg-[#141419] shadow-lg sm:h-28 sm:w-[76px]">
                    <img
                      src={posterSrc}
                      alt=""
                      crossOrigin="anonymous"
                      onError={() => setHeroPosterBroken(true)}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                )}

                <span className="studio-hub__icon-ring" aria-hidden="true">
                  <ChevronRight
                    size={17}
                    strokeWidth={2.2}
                    className="transition-transform group-hover:translate-x-0.5"
                  />
                </span>
              </div>
            </button>
          </section>

          {/* ── 2. RITUEL MENSUEL : RÉCAP' MENSUEL ── */}
          <section aria-labelledby="hub-monthly-label">
            <div className="studio-hub__eyebrow">
              <h2 id="hub-monthly-label" className="studio-hub__eyebrow-text">
                Chaque mois · Rewind
              </h2>
              <span className="studio-hub__eyebrow-rule" aria-hidden="true" />
            </div>

            <button
              type="button"
              onClick={() => setTool('recap')}
              aria-label="Créer le récapitulatif mensuel"
              className="studio-hub__monthly-wrap group relative block w-full rounded-3xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lab-accent)]"
            >
              <div className="studio-hub__monthly-card">
                {recentPosters.length > 0 && (
                  <div className="studio-hub__contact-sheet" aria-hidden="true">
                    <div className="absolute inset-0 -left-[12%] -top-[18%] flex h-[140%] w-[130%] -rotate-6 gap-2.5">
                      {Array.from({ length: 4 }).map((_, colIdx) => (
                        <div
                          key={colIdx}
                          className={`flex flex-1 flex-col gap-2.5 ${colIdx % 2 !== 0 ? 'pt-9' : ''}`}
                        >
                          {Array.from({ length: 4 }).map((__, rowIdx) => {
                            const poster =
                              recentPosters[(colIdx * 4 + rowIdx) % recentPosters.length];
                            return (
                              <div
                                key={rowIdx}
                                className="aspect-[2/3] w-full flex-shrink-0 overflow-hidden rounded-lg bg-white/[0.04]"
                              >
                                <img
                                  src={poster}
                                  alt=""
                                  crossOrigin="anonymous"
                                  onError={() => markPosterBroken(poster)}
                                  className="h-full w-full object-cover"
                                />
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="studio-hub__monthly-vignette" aria-hidden="true" />

                <div className="relative z-10 flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F4F1EA]/80 backdrop-blur-md">
                    <Layers size={11} strokeWidth={2.4} aria-hidden="true" />
                    Fresque mensuelle
                  </span>

                  <span className="studio-hub__icon-ring" aria-hidden="true">
                    <Film size={16} strokeWidth={1.6} />
                  </span>
                </div>

                <div className="relative z-10 flex items-end justify-between gap-4">
                  <div>
                    <h3 className="studio-hub__serif text-4xl leading-[0.95] sm:text-5xl">
                      Récap&apos;{' '}
                      <span className="studio-hub__gradient-word animate-gradient-x animate-title-glow">
                        Mensuel
                      </span>
                    </h3>
                    <p className="mt-2 max-w-md text-xs leading-relaxed text-[#F4F1EA]/65 sm:text-sm">
                      Assemblez vos séances, notes et temps forts du mois.
                    </p>
                  </div>

                  <span className="studio-hub__icon-ring hidden sm:grid" aria-hidden="true">
                    <ChevronRight
                      size={17}
                      strokeWidth={2.2}
                      className="transition-transform group-hover:translate-x-0.5"
                    />
                  </span>
                </div>
              </div>
            </button>
          </section>

          {/* ── 3. BILAN ANNUEL : TOP / DOWN ANNUEL ── */}
          <section aria-labelledby="hub-annual-label">
            <div className="studio-hub__eyebrow">
              <h2 id="hub-annual-label" className="studio-hub__eyebrow-text">
                Chaque année · Bilan
              </h2>
              <span className="studio-hub__eyebrow-rule" aria-hidden="true" />
            </div>

            <button
              type="button"
              onClick={() => setTool('topdown')}
              aria-label="Créer le TOP / DOWN annuel"
              className="studio-hub__annual-card group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lab-accent)]"
            >
              <div className="flex min-w-0 items-center gap-4">
                <span className="studio-hub__icon-ring" aria-hidden="true">
                  <Trophy size={16} strokeWidth={1.6} />
                </span>

                <div className="min-w-0">
                  <h3 className="studio-hub__serif text-2xl leading-none sm:text-3xl">
                    TOP / DOWN Annuel
                  </h3>
                  <p className="mt-1 truncate text-xs text-[#F4F1EA]/55 sm:text-sm">
                    Vos meilleurs et vos pires films de l&apos;année.
                  </p>
                </div>
              </div>

              <ChevronRight
                size={17}
                strokeWidth={2.2}
                aria-hidden="true"
                className="shrink-0 text-[#F4F1EA]/50 transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--lab-accent)]"
              />
            </button>
          </section>
        </main>
      )}
    </div>
  );
}

export default Studio;