import { useEffect, useState } from 'react';
import { ChevronRight, Layers, Film, Ticket, Trophy } from 'lucide-react';
import '../Studio.css';

export function Studio({
  onSelectTool,
  onLock,
  pendingFilm,
  historyData,
  onHeaderRight,
  onHeaderTitle,
}) {
  const [brokenPosters, setBrokenPosters] = useState(() => new Set());
  const [heroPosterBroken, setHeroPosterBroken] = useState(false);

  useEffect(() => {
    onHeaderTitle?.('Atelier');
  }, [onHeaderTitle]);

  useEffect(() => {
    if (!onLock || !onHeaderRight) return undefined;

    onHeaderRight(
      <button
        type="button"
        onClick={onLock}
        aria-label="Verrouiller l’Atelier"
        title="Verrouiller l’Atelier"
        className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-[#121216]/90 text-[#F5F2EC]/80 backdrop-blur-md transition-all hover:border-red-400/40 hover:text-red-300 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lab-accent)]"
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

  const handleSelectTool = (tool) => {
    onSelectTool?.(tool);
  };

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

  const bgImage =
    pendingFilm?.affiche && !heroPosterBroken ? getPosterUrl(pendingFilm.affiche) : null;

  const recentPosters = (historyData || [])
    .filter((f) => f.affiche)
    .map((f) => getPosterUrl(f.affiche))
    .filter((src) => !brokenPosters.has(src))
    .slice(0, 16);

  return (
    <div className="studio-hub animate-in fade-in duration-500">
      <div className="studio-hub__grain" aria-hidden="true" />

      <main
        className="studio-hub__inner space-y-10 pb-16"
        style={{ paddingTop: 'calc(var(--header-total-height, 96px) + 1.5rem)' }}
      >
        {/* ── ÉVÉNEMENT DU MOIS (RÉCAP MENSUEL) ── */}
        <section
          className="mx-auto w-full max-w-[960px] px-6"
          aria-labelledby="hub-recap-heading"
        >
          <div className="studio-hub__section-head">
            <h2 id="hub-recap-heading" className="studio-hub__section-label">
              L&apos;événement du mois
            </h2>
            <span className="studio-hub__section-rule" aria-hidden="true" />
          </div>

          <button
            type="button"
            onClick={() => handleSelectTool('recap')}
            aria-label="Créer le récapitulatif mensuel"
            className="studio-hub__hero-wrap group relative block w-full rounded-3xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lab-accent)] focus-visible:ring-offset-4 focus-visible:ring-offset-[var(--lab-bg)]"
          >
            {/* Feuillets empilés en arrière-plan (effet planche / tirage) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-3 -bottom-2.5 h-full rounded-3xl border border-white/[0.06] bg-[#0b0b0e] transition-transform duration-300 group-hover:translate-y-0.5"
            />

            <div className="studio-hub__hero-card">
              {/* Planche-contact d'affiches */}
              {recentPosters.length > 0 && (
                <div className="studio-hub__contact-sheet" aria-hidden="true">
                  <div className="absolute inset-0 -left-[15%] -top-[20%] flex h-[145%] w-[135%] -rotate-6 gap-2.5">
                    {Array.from({ length: 4 }).map((_, colIdx) => (
                      <div
                        key={colIdx}
                        className={`flex flex-1 flex-col gap-2.5 ${colIdx % 2 !== 0 ? 'pt-10' : ''}`}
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
                                className="h-full w-full object-cover"
                                crossOrigin="anonymous"
                                alt=""
                                onError={() => markPosterBroken(poster)}
                              />
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="studio-hub__hero-vignette" aria-hidden="true" />

              {/* Barre supérieure */}
              <div className="relative z-10 flex items-start justify-between gap-4">
                <span className="studio-hub__badge">
                  <Layers size={11} strokeWidth={2.75} aria-hidden="true" />
                  Récap à partager
                </span>

                <span className="studio-hub__icon-badge" aria-hidden="true">
                  <Film size={16} strokeWidth={1.6} />
                </span>
              </div>

              {/* Contenu éditorial bas */}
              <div className="relative z-10 flex items-end justify-between gap-6">
                <div>
                  <div className="mb-2 flex items-center gap-2.5">
                    <span
                      className="h-[1.5px] w-7 rounded-full"
                      style={{ backgroundColor: 'var(--lab-accent)' }}
                      aria-hidden="true"
                    />
                    <span
                      className="text-[10px] font-bold uppercase tracking-[0.28em]"
                      style={{ color: 'var(--lab-accent)' }}
                    >
                      Rewind exclusif
                    </span>
                  </div>

                  <h3 className="studio-hub__title-serif mb-2 text-4xl leading-[0.95] sm:text-5xl">
                    Récap&apos;{' '}
                    <span className="studio-hub__gradient-word animate-gradient-x animate-title-glow">
                      Mensuel
                    </span>
                  </h3>

                  <p className="max-w-md text-xs leading-relaxed text-[#F5F2EC]/70 sm:text-sm">
                    Assemblez votre{' '}
                    <span className="font-medium text-[#F5F2EC]">fresque narrative</span> et
                    partagez vos temps forts du mois.
                  </p>
                </div>

                <span
                  aria-hidden="true"
                  className="mb-1 hidden h-10 w-10 flex-shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.03] text-[#F5F2EC]/75 transition-all group-hover:translate-x-1 group-hover:border-[var(--lab-accent)]/40 group-hover:text-[var(--lab-accent)] sm:grid"
                >
                  <ChevronRight size={18} strokeWidth={2.2} />
                </span>
              </div>
            </div>
          </button>
        </section>

        {/* ── CRÉATIONS RAPIDES ── */}
        <section className="mx-auto w-full max-w-[960px]" aria-labelledby="hub-quick-heading">
          <div className="studio-hub__section-head px-6">
            <h2 id="hub-quick-heading" className="studio-hub__section-label">
              Créations rapides
            </h2>
            <span className="studio-hub__section-rule" aria-hidden="true" />
          </div>

          <div className="relative">
            <div className="grid grid-flow-col auto-cols-[168px] snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-3 scrollbar-hide md:grid-flow-row md:auto-cols-auto md:grid-cols-2 md:gap-5 md:overflow-visible">
              {/* Story Séance */}
              <button
                type="button"
                onClick={() => handleSelectTool('seance')}
                aria-label={
                  pendingFilm
                    ? `Créer une story pour ${pendingFilm.titre}`
                    : 'Créer une story de séance'
                }
                className="studio-hub__quick-card group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lab-accent)]"
              >
                {bgImage ? (
                  <>
                    <img
                      src={bgImage}
                      className="absolute inset-0 z-0 h-full w-full object-cover opacity-45 saturate-75 transition-transform duration-700 group-hover:scale-105"
                      alt=""
                      crossOrigin="anonymous"
                      onError={() => setHeroPosterBroken(true)}
                    />
                    <div
                      className="absolute inset-0 z-[1]"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(14,14,17,0.55) 0%, rgba(14,14,17,0.78) 55%, rgba(8,8,10,0.96) 100%)',
                      }}
                    />
                  </>
                ) : (
                  <div
                    className="absolute inset-0 z-0"
                    style={{
                      background:
                        'radial-gradient(circle at 80% 15%, color-mix(in srgb, var(--lab-accent) 12%, transparent), transparent 60%), linear-gradient(160deg, #131317 0%, #09090b 100%)',
                    }}
                  />
                )}

                <div className="relative z-10 flex h-full flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-semibold uppercase tracking-[0.22em] text-[#F5F2EC]/45">
                      01 · Format 9:16
                    </span>
                    <span className="studio-hub__icon-badge !h-8 !w-8">
                      <Ticket size={15} strokeWidth={1.6} />
                    </span>
                  </div>

                  <div>
                    <h3 className="studio-hub__title-serif mb-1 text-2xl leading-[1.02] sm:text-[1.75rem]">
                      Story
                      <br />
                      Séance
                    </h3>
                    <p className="line-clamp-2 text-xs leading-snug text-[#F5F2EC]/65">
                      {pendingFilm
                        ? `Annoncer « ${pendingFilm.titre} »`
                        : 'Annoncer votre prochaine séance.'}
                    </p>
                  </div>
                </div>
              </button>

              {/* TOP / DOWN annuel */}
              <button
                type="button"
                onClick={() => handleSelectTool('topdown')}
                aria-label="Créer le TOP / DOWN annuel"
                className="studio-hub__quick-card group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lab-accent)]"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-0"
                  style={{
                    background:
                      'radial-gradient(circle at 85% 20%, color-mix(in srgb, var(--lab-accent) 10%, transparent), transparent 62%), linear-gradient(160deg, #131317 0%, #09090b 100%)',
                  }}
                />

                <div className="relative z-10 flex h-full flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-semibold uppercase tracking-[0.22em] text-[#F5F2EC]/45">
                      02 · Bilan
                    </span>
                    <span className="studio-hub__icon-badge !h-8 !w-8">
                      <Trophy size={15} strokeWidth={1.6} />
                    </span>
                  </div>

                  <div>
                    <h3 className="studio-hub__title-serif mb-1 text-2xl leading-[1.02] sm:text-[1.75rem]">
                      TOP / DOWN
                      <br />
                      Annuel
                    </h3>
                    <p className="line-clamp-2 text-xs leading-snug text-[#F5F2EC]/65">
                      Vos meilleurs et vos pires films de l&apos;année.
                    </p>
                  </div>
                </div>
              </button>
            </div>

            {/* Fondu de défilement horizontal sur mobile */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 z-20 flex w-12 items-center justify-end pr-2 md:hidden"
              style={{
                background: 'linear-gradient(90deg, transparent 0%, var(--lab-bg) 88%)',
              }}
            >
              <span className="grid h-7 w-7 place-items-center rounded-full border border-white/10 bg-[#121216]/90 text-[#F5F2EC]/75 backdrop-blur-md">
                <ChevronRight size={14} />
              </span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default Studio;