import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { readLastSeenFilm } from '../utils/lastSeenFilm';

export const EXIT_MS = 1700; // fondu (0,4 s) + souvenir qui reste sur l'appli
const BG = '#070505';
const EASE = [0.22, 1, 0.36, 1];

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

      {/* Prolongement flouté vers le bas : reprend la couleur du bas de l'affiche */}
      {film && (
        <motion.div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[56%] overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: isLeaving ? 0 : ready ? 0.85 : 0 }}
          transition={{ duration: isLeaving ? 0.35 : 0.5, ease: EASE }}
          style={{
            maskImage: 'linear-gradient(to bottom, transparent 0%, #000 32%, #000 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, #000 32%, #000 100%)',
          }}
        >
          <img
            src={film.affiche}
            alt=""
            aria-hidden="true"
            className="h-full w-full scale-125 object-cover object-bottom saturate-125 blur-3xl"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(to bottom, rgba(7,5,5,0.1) 0%, rgba(7,5,5,0.45) 55%, #070505 100%)',
            }}
          />
        </motion.div>
      )}

      {/* Carte-souvenir unique : poster full-width collé en haut au chargement, repli en bandeau supérieur */}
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
          initial={false}
          animate={
            isLeaving
              ? {
                  top: 'calc(env(safe-area-inset-top) + 8px)',
                  width: 'min(420px, calc(100% - 32px))',
                  height: 84,
                  borderRadius: 16,
                  padding: '10px 16px 10px 10px',
                  opacity: [1, 1, 1, 0],
                }
              : {
                  top: 0,
                  width: '100%',
                  height: '100lvh',
                  borderRadius: 0,
                  padding: 0,
                  opacity: ready || !film ? 1 : 0,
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
              : { duration: 0.35, ease: EASE }
          }
        >
          {/* Poster aligné en haut, pleine largeur, fondu uniquement sur le bas */}
          {film && (
            <motion.div
              className="relative shrink-0 overflow-hidden"
              animate={
                isLeaving
                  ? {
                      width: 44,
                      height: 64,
                      borderRadius: 8,
                      marginTop: 0,
                    }
                  : {
                      width: '100%',
                      height: '82%',
                      borderRadius: 0,
                      marginTop: 0,
                    }
              }
              transition={{ duration: 0.55, ease: EASE }}
              style={
                isLeaving
                  ? undefined
                  : {
                      maskImage:
                        'linear-gradient(to bottom, #000 0%, #000 68%, rgba(0,0,0,0.45) 86%, transparent 100%)',
                      WebkitMaskImage:
                        'linear-gradient(to bottom, #000 0%, #000 68%, rgba(0,0,0,0.45) 86%, transparent 100%)',
                    }
              }
            >
              <motion.img
                src={film.affiche}
                alt=""
                onLoad={() => setReady(true)}
                className="h-full w-full object-cover object-top"
                animate={{
                  scale: reduce ? 1 : isLeaving ? 1 : 1.03,
                }}
                transition={{ duration: isLeaving ? 0.5 : 2.6, ease: EASE }}
              />
            </motion.div>
          )}

          {/* Cartel textuel : posé sur le prolongement flouté en bas, puis aligné au bandeau */}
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
                    paddingBottom: 'calc(env(safe-area-inset-bottom) + 32px)',
                    justifyContent: 'flex-end',
                  }
            }
            transition={{ duration: 0.55, ease: EASE }}
          >
            {!isLeaving && film && (
              <p className="font-outfit text-[15px] tracking-wide opacity-80">
                {since(film.iso)}
              </p>
            )}
            <motion.p
              className="truncate font-galinoy italic leading-[1.06]"
              animate={{
                fontSize: isLeaving ? 22 : 42,
                marginTop: isLeaving ? 0 : 4,
              }}
              transition={{ duration: 0.55, ease: EASE }}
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