import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { readLastSeenFilm } from '../utils/lastSeenFilm';

export const EXIT_MS = 1700;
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
      className="fixed inset-0 z-[99999] overflow-hidden text-[#f4eee4]"
      style={{ height: '100lvh', pointerEvents: 'none' }}
      role="status"
      aria-label="Chargement de ton journal"
    >
      {/* Couche plein écran : fondu de sortie propre */}
      <motion.div
        className="absolute inset-0"
        style={{ background: BG, pointerEvents: isLeaving ? 'none' : 'auto' }}
        initial={{ opacity: 1 }}
        animate={{ opacity: isLeaving ? 0 : 1 }}
        transition={{ duration: 0.45, ease: EASE }}
      >
        {film && (
          <>
            {/* Prolongement flouté vers le bas */}
            <motion.div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[58%] overflow-hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: ready ? 0.9 : 0.2 }}
              transition={{ duration: 0.5, ease: EASE }}
              style={{
                maskImage: 'linear-gradient(to bottom, transparent 0%, #000 35%, #000 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, #000 35%, #000 100%)',
              }}
            >
              <img
                src={film.affiche}
                alt=""
                aria-hidden="true"
                className="h-full w-full scale-125 object-cover object-bottom saturate-150 blur-3xl"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(to bottom, rgba(7,5,5,0.05) 0%, rgba(7,5,5,0.38) 60%, #070505 100%)',
                }}
              />
            </motion.div>

            {/* Affiche full-width collée en haut, fondu uniquement en bas */}
            <motion.div
              className="absolute inset-x-0 top-0 h-[82%] overflow-hidden"
              initial={{ opacity: 0, scale: reduce ? 1 : 1.04 }}
              animate={{
                opacity: ready ? 1 : 0.35,
                scale: reduce ? 1 : isLeaving ? 1.06 : 1,
              }}
              transition={{ duration: isLeaving ? 0.45 : 0.55, ease: EASE }}
              style={{
                maskImage:
                  'linear-gradient(to bottom, #000 0%, #000 70%, rgba(0,0,0,0.45) 88%, transparent 100%)',
                WebkitMaskImage:
                  'linear-gradient(to bottom, #000 0%, #000 70%, rgba(0,0,0,0.45) 88%, transparent 100%)',
              }}
            >
              <img
                src={film.affiche}
                alt=""
                onLoad={() => setReady(true)}
                className="h-full w-full object-cover object-top"
              />
            </motion.div>
          </>
        )}

        {/* Cartel bas : reste stable jusqu'au fondu */}
        <div
          className="absolute inset-x-0 bottom-0 px-6"
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 32px)' }}
        >
          {film && <p className="font-outfit text-[16px] opacity-80">{since(film.iso)}</p>}
          <p className="mt-1 line-clamp-2 font-galinoy italic text-[42px] leading-[1.05]">
            {title}
          </p>
        </div>
      </motion.div>

      {/* Bandeau souvenir : entrée en translation/opacité seule (zéro reflow) */}
      {isLeaving && (film || hasPending) && (
        <motion.div
          className="mx-auto flex max-w-[420px] items-center gap-3 rounded-2xl border border-[#f4eee4]/10 p-2.5 pr-4 shadow-2xl"
          style={{
            position: 'fixed',
            left: 16,
            right: 16,
            top: 'calc(env(safe-area-inset-top) + 8px)',
            background: 'rgba(15, 11, 11, 0.94)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
          }}
          initial={{ opacity: 0, y: reduce ? 0 : -14, scale: reduce ? 1 : 0.98 }}
          animate={{
            opacity: [0, 1, 1, 0],
            y: 0,
            scale: 1,
          }}
          transition={{
            opacity: { duration: EXIT_MS / 1000, times: [0, 0.14, 0.84, 1] },
            y: { duration: 0.4, ease: EASE },
            scale: { duration: 0.4, ease: EASE },
          }}
        >
          {film && (
            <img
              src={film.affiche}
              alt=""
              className="h-16 w-11 shrink-0 rounded-lg object-cover"
            />
          )}
          <div className="min-w-0">
            <p className="truncate font-galinoy italic text-[22px] leading-tight">
              {title}
            </p>
            {subtitle && (
              <p className="truncate font-outfit text-[13px] opacity-70">
                {subtitle}
              </p>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}