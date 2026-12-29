import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { readLastSeenFilm } from '../utils/lastSeenFilm';

export const EXIT_MS = 1200; // fondu net du poster + rémanence chromatique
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

  return (
    <div
      className="fixed inset-0 z-[99999] overflow-hidden text-[#f4eee4]"
      style={{ height: '100lvh', pointerEvents: 'none' }}
      role="status"
      aria-label="Chargement de ton journal"
    >
      {/* Voile sombre de base : s'efface vite pour libérer l'appli */}
      <motion.div
        className="absolute inset-0"
        style={{ background: BG, pointerEvents: isLeaving ? 'none' : 'auto' }}
        initial={{ opacity: 1 }}
        animate={{ opacity: isLeaving ? 0 : 1 }}
        transition={{ duration: reduce ? 0.15 : 0.35, ease: EASE }}
      />

      {/* Écho chromatique : prolonge le bas de l'affiche et survit en rémanence */}
      {film && (
        <motion.div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[66%] overflow-hidden"
          style={{
            mixBlendMode: isLeaving ? 'screen' : 'normal',
            maskImage: 'linear-gradient(to bottom, transparent 0%, #000 32%, #000 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, #000 32%, #000 100%)',
          }}
          initial={{ opacity: 0 }}
          animate={{
            opacity: isLeaving ? 0 : ready ? 0.92 : 0.2,
            scale: reduce ? 1 : isLeaving ? 1.18 : 1.05,
            y: reduce ? 0 : isLeaving ? -24 : 0,
          }}
          transition={
            isLeaving
              ? {
                  opacity: { duration: EXIT_MS / 1000, ease: [0.16, 1, 0.3, 1] },
                  scale: { duration: EXIT_MS / 1000, ease: EASE },
                  y: { duration: EXIT_MS / 1000, ease: EASE },
                }
              : { duration: 0.55, ease: EASE }
          }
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
                'linear-gradient(to bottom, rgba(7,5,5,0.04) 0%, rgba(7,5,5,0.34) 62%, #070505 100%)',
            }}
          />
        </motion.div>
      )}

      {/* Affiche full-width collée en haut : fondu uniquement sur le bas */}
      {film && (
        <motion.div
          className="pointer-events-none absolute inset-x-0 top-0 h-[82%] overflow-hidden"
          style={{
            maskImage:
              'linear-gradient(to bottom, #000 0%, #000 70%, rgba(0,0,0,0.45) 88%, transparent 100%)',
            WebkitMaskImage:
              'linear-gradient(to bottom, #000 0%, #000 70%, rgba(0,0,0,0.45) 88%, transparent 100%)',
          }}
          initial={{ opacity: 0, scale: reduce ? 1 : 1.03 }}
          animate={{
            opacity: isLeaving ? 0 : ready ? 1 : 0.35,
            scale: reduce ? 1 : isLeaving ? 1.06 : 1,
            y: reduce ? 0 : isLeaving ? -18 : 0,
          }}
          transition={{
            duration: reduce ? 0.15 : isLeaving ? 0.38 : 0.55,
            ease: EASE,
          }}
        >
          <img
            src={film.affiche}
            alt=""
            onLoad={() => setReady(true)}
            className="h-full w-full object-cover object-top"
          />
        </motion.div>
      )}

      {/* Cartel bas : s'efface en même temps que le poster */}
      <motion.div
        className="pointer-events-none absolute inset-x-0 bottom-0 px-6"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 32px)' }}
        initial={{ opacity: 0, y: reduce ? 0 : 8 }}
        animate={{
          opacity: isLeaving ? 0 : 1,
          y: reduce ? 0 : isLeaving ? -10 : 0,
        }}
        transition={{
          duration: reduce ? 0.15 : isLeaving ? 0.32 : 0.5,
          ease: EASE,
        }}
      >
        {film && <p className="font-outfit text-[16px] opacity-80">{since(film.iso)}</p>}
        <p className="mt-1 line-clamp-2 font-galinoy italic text-[42px] leading-[1.05]">
          {title}
        </p>
      </motion.div>
    </div>
  );
}