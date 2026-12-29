import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { readLastSeenFilm } from '../utils/lastSeenFilm';

export const EXIT_MS = 1700; // fondu (0,4 s) + souvenir qui reste sur l'appli
const BG = '#070505';
const EASE = [0.22, 1, 0.36, 1];
const POSTER_EDGE_MASK =
  'radial-gradient(ellipse 88% 92% at 50% 46%, #000 58%, rgba(0,0,0,0.72) 78%, transparent 100%)';

function since(iso) {
  const [y, m, d] = String(iso || '').slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return 'La dernière fois';
  const today = new Date();
  const days = Math.round(
    (new Date(today.getFullYear(), today.getMonth(), today.getDate()) - new Date(y, m - 1, d)) / 86400000
  );
  if (days <= 0) return 'Aujourd’hui';
  if (days === 1) return 'Hier';
  if (days < 31) return `Il y a ${days} jours`;
  if (days < 365) return `Il y a ${Math.floor(days / 30.4) || 1} mois`;
  return days < 730 ? 'Il y a un an' : `Il y a ${Math.floor(days / 365)} ans`;
}

export function LoadingScreen({ isLeaving = false, hasPending = false }) {
  const [film] = useState(readLastSeenFilm);
  const [ready, setReady] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    const html = document.documentElement;
    const previous = html.style.backgroundColor;
    html.style.backgroundColor = BG;
    return () => {
      html.style.backgroundColor = previous;
    };
  }, []);

  const title = hasPending ? 'Et aujourd’hui ?' : film?.titre || 'Grand Écran';
  const subtitle = film
    ? hasPending
      ? `${since(film.iso)} : ${film.titre}`
      : since(film.iso)
    : null;

  return (
    <div
      className="fixed left-0 top-0 z-[99999] w-full overflow-hidden text-[#f4eee4]"
      style={{ height: '100lvh', pointerEvents: 'none' }}
      role="status"
      aria-label="Chargement de ton journal"
    >
      {/* Voile de fond qui s'efface progressivement pour révéler l'appli */}
      <motion.div
        className="absolute inset-0"
        style={{ background: BG, pointerEvents: isLeaving ? 'none' : 'auto' }}
        initial={{ opacity: 1 }}
        animate={{ opacity: isLeaving ? 0 : 1 }}
        transition={{ duration: 0.42, ease: EASE }}
      />

      {/* Halo chromatique issu de l'affiche */}
      {film && (
        <motion.div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          initial={{ opacity: 0, scale: reduce ? 1 : 1.08 }}
          animate={{
            opacity: isLeaving ? 0 : ready ? 0.65 : 0.15,
            scale: isLeaving ? 1.12 : 1,
          }}
          transition={{ duration: isLeaving ? 0.35 : 0.9, ease: EASE }}
        >
          <img
            src={film.affiche}
            alt=""
            aria-hidden="true"
            className="h-full w-full scale-125 object-cover saturate-125 blur-3xl"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 46%, rgba(7,5,5,0.08) 0%, rgba(7,5,5,0.82) 72%, #070505 100%)',
            }}
          />
        </motion.div>
      )}

      {/* Carte-souvenir unique : entrée fondue plein cadre, repli en bandeau supérieur au départ */}
      {(film || hasPending) && (
        <motion.div
          className="absolute inset-x-0 mx-auto flex overflow-hidden"
          style={{
            background: isLeaving ? 'rgba(15, 11, 11, 0.94)' : 'transparent',
            backdropFilter: isLeaving ? 'blur(14px)' : 'none',
            WebkitBackdropFilter: isLeaving ? 'blur(14px)' : 'none',
            border: isLeaving ? '1px solid rgba(244, 238, 228, 0.08)' : 'none',
            boxShadow: isLeaving ? '0 24px 60px rgba(0, 0, 0, 0.55)' : 'none',
          }}
          initial={
            reduce
              ? {
                  top: 'calc(env(safe-area-inset-top) + 12px)',
                  width: 'min(520px, calc(100% - 24px))',
                  height: 'calc(100lvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 24px)',
                  borderRadius: 0,
                  padding: 0,
                  opacity: 0,
                }
              : {
                  top: 'calc(env(safe-area-inset-top) + 28px)',
                  width: 'min(520px, calc(100% - 24px))',
                  height: 'calc(100lvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 24px)',
                  borderRadius: 0,
                  padding: 0,
                  opacity: 0,
                  scale: 0.96,
                }
          }
          animate={
            isLeaving
              ? {
                  top: 'calc(env(safe-area-inset-top) + 8px)',
                  width: 'min(420px, calc(100% - 32px))',
                  height: 84,
                  borderRadius: 16,
                  padding: '10px 16px 10px 10px',
                  scale: 1,
                  opacity: [1, 1, 1, 0],
                }
              : {
                  top: 'calc(env(safe-area-inset-top) + 12px)',
                  width: 'min(520px, calc(100% - 24px))',
                  height: 'calc(100lvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 24px)',
                  borderRadius: 0,
                  padding: 0,
                  scale: 1,
                  opacity: ready || !film ? 1 : 0.35,
                }
          }
          transition={
            isLeaving
              ? {
                  top: { duration: 0.55, ease: EASE },
                  width: { duration: 0.55, ease: EASE },
                  height: { duration: 0.55, ease: EASE },
                  borderRadius: { duration: 0.55, ease: EASE },
                  padding: { duration: 0.45, ease: EASE },
                  opacity: { duration: EXIT_MS / 1000, times: [0, 0.12, 0.85, 1] },
                }
              : { duration: 0.75, ease: EASE }
          }
        >
          {/* Affiche : bords adoucis au chargement, vignette nette au repli */}
          {film && (
            <motion.div
              className="relative shrink-0 overflow-hidden"
              animate={
                isLeaving
                  ? { width: 44, height: 64, borderRadius: 8 }
                  : { width: '100%', height: '100%', borderRadius: 0 }
              }
              transition={{ duration: 0.55, ease: EASE }}
              style={
                isLeaving
                  ? undefined
                  : {
                      maskImage: POSTER_EDGE_MASK,
                      WebkitMaskImage: POSTER_EDGE_MASK,
                    }
              }
            >
              <motion.img
                src={film.affiche}
                alt=""
                onLoad={() => setReady(true)}
                className="h-full w-full object-cover"
                initial={{ scale: reduce ? 1 : 1.09, opacity: 0.6 }}
                animate={{
                  scale: reduce ? 1 : isLeaving ? 1 : 1.02,
                  opacity: 1,
                }}
                transition={{
                  scale: { duration: isLeaving ? 0.5 : 3.2, ease: EASE },
                  opacity: { duration: 0.65, ease: EASE },
                }}
              />

              {/* Fondu vertical court en bas + léger bord diffus sur les côtés */}
              <motion.div
                className="pointer-events-none absolute inset-0"
                animate={{ opacity: isLeaving ? 0 : 1 }}
                transition={{ duration: 0.25 }}
                style={{
                  background: [
                    'linear-gradient(to top, #070505 0%, rgba(7,5,5,0.72) 22%, transparent 44%)',
                    'linear-gradient(to right, rgba(7,5,5,0.65) 0%, transparent 14%, transparent 86%, rgba(7,5,5,0.65) 100%)',
                    'linear-gradient(to bottom, rgba(7,5,5,0.45) 0%, transparent 14%)',
                  ].join(', '),
                }}
              />
            </motion.div>
          )}

          {/* Cartel textuel : entrée décalée, puis aligné à droite de la vignette au repli */}
          <motion.div
            className="flex min-w-0 flex-col justify-end"
            animate={
              isLeaving
                ? {
                    position: 'relative',
                    paddingLeft: 12,
                    paddingRight: 0,
                    paddingBottom: 0,
                    justifyContent: 'center',
                    flex: 1,
                  }
                : {
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    paddingLeft: 24,
                    paddingRight: 24,
                    paddingBottom: 26,
                    justifyContent: 'flex-end',
                  }
            }
            transition={{ duration: 0.55, ease: EASE }}
          >
            {!isLeaving && film && (
              <motion.p
                className="font-outfit text-[15px] tracking-wide opacity-80"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: ready ? 0.8 : 0, y: ready ? 0 : 10 }}
                transition={{ duration: 0.55, delay: 0.15, ease: EASE }}
              >
                {since(film.iso)}
              </motion.p>
            )}
            <motion.p
              className="truncate font-galinoy italic leading-[1.06]"
              initial={{ opacity: 0, y: 14 }}
              animate={{
                opacity: 1,
                y: 0,
                fontSize: isLeaving ? 22 : 40,
                marginTop: isLeaving ? 0 : 4,
              }}
              transition={{ duration: 0.6, delay: isLeaving ? 0 : 0.22, ease: EASE }}
              style={!isLeaving ? { whiteSpace: 'normal' } : undefined}
            >
              {title}
            </motion.p>
            {isLeaving && subtitle && (
              <p className="truncate font-outfit text-[13px] opacity-70">
                {subtitle}
              </p>
            )}
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}