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

      {/* Halo chromatique issu de l'affiche (désaturé/assombri pour ne pas écraser le texte) */}
      {film && (
        <motion.div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: isLeaving ? 0 : ready ? 0.55 : 0 }}
          transition={{ duration: isLeaving ? 0.35 : 0.5, ease: EASE }}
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
                'radial-gradient(circle at 50% 44%, rgba(7,5,5,0.12) 0%, rgba(7,5,5,0.86) 76%, #070505 100%)',
            }}
          />
        </motion.div>
      )}

      {/* Carte-souvenir unique : plein cadre au chargement, repli en bandeau supérieur au départ */}
      {(film || hasPending) && (
        <motion.div
          className="absolute inset-x-0 mx-auto flex overflow-hidden shadow-2xl"
          style={{
            background: isLeaving ? 'rgba(15, 11, 11, 0.94)' : 'transparent',
            backdropFilter: isLeaving ? 'blur(14px)' : 'none',
            WebkitBackdropFilter: isLeaving ? 'blur(14px)' : 'none',
            border: isLeaving ? '1px solid rgba(244, 238, 228, 0.08)' : 'none',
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
                  top: 'calc(env(safe-area-inset-top) + 12px)',
                  width: 'min(520px, calc(100% - 24px))',
                  height: 'calc(100lvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 24px)',
                  borderRadius: 24,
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
          {/* Affiche : occupe tout le cadre au chargement, devient vignette à gauche au repli */}
          {film && (
            <motion.div
              className="relative shrink-0 overflow-hidden"
              animate={
                isLeaving
                  ? { width: 44, height: 64, borderRadius: 8 }
                  : { width: '100%', height: '100%', borderRadius: 24 }
              }
              transition={{ duration: 0.55, ease: EASE }}
            >
              <motion.img
                src={film.affiche}
                alt=""
                onLoad={() => setReady(true)}
                className="h-full w-full object-cover"
                animate={{
                  scale: reduce ? 1 : isLeaving ? 1 : 1.03,
                }}
                transition={{ duration: isLeaving ? 0.5 : 2.6, ease: EASE }}
              />
              {/* Dégradé court uniquement en bas de l'affiche pendant le chargement */}
              <motion.div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[28%]"
                animate={{ opacity: isLeaving ? 0 : 1 }}
                transition={{ duration: 0.25 }}
                style={{
                  background:
                    'linear-gradient(to top, #070505 0%, rgba(7,5,5,0.72) 55%, transparent 100%)',
                }}
              />
            </motion.div>
          )}

          {/* Cartel textuel : superposé en bas au chargement, aligné à droite de la vignette au repli */}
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
                    paddingLeft: 20,
                    paddingRight: 20,
                    paddingBottom: 22,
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
                fontSize: isLeaving ? 22 : 40,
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