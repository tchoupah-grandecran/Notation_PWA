import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { readLastSeenFilm } from '../utils/lastSeenFilm';

export const EXIT_MS = 850; // montée du marque-page + fondu de sortie court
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
      {/* Voile sombre : s'efface rapidement pour révéler l'appli */}
      <motion.div
        className="absolute inset-0"
        style={{ background: BG, pointerEvents: isLeaving ? 'none' : 'auto' }}
        initial={{ opacity: 1 }}
        animate={{ opacity: isLeaving ? 0 : 1 }}
        transition={{ duration: reduce ? 0.15 : 0.38, ease: EASE }}
      />

      {/* Prolongement flouté vers le bas : suit la montée de l'affiche */}
      {film && (
        <motion.div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] overflow-hidden"
          style={{
            maskImage: 'linear-gradient(to bottom, transparent 0%, #000 34%, #000 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, #000 34%, #000 100%)',
          }}
          initial={{ opacity: 0 }}
          animate={{
            opacity: isLeaving ? 0 : ready ? 0.9 : 0.2,
            y: reduce ? 0 : isLeaving ? -84 : 0,
            scale: reduce ? 1 : isLeaving ? 1.08 : 1,
          }}
          transition={{
            duration: reduce ? 0.15 : isLeaving ? EXIT_MS / 1000 : 0.55,
            ease: EASE,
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
      )}

      {/* Affiche full-width collée en haut : glisse vers le haut en s'estompant */}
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
            y: reduce ? 0 : isLeaving ? -110 : 0,
            scale: reduce ? 1 : isLeaving ? 1.04 : 1,
          }}
          transition={{
            duration: reduce ? 0.15 : isLeaving ? 0.45 : 0.55,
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

      {/* Marque-page : remonte depuis le bas vers la zone haute puis s'efface */}
      <motion.div
        className="pointer-events-none absolute inset-x-0 px-6"
        style={{
          bottom: 'calc(env(safe-area-inset-bottom) + 32px)',
        }}
        initial={{ opacity: 0, y: reduce ? 0 : 12 }}
        animate={
          isLeaving
            ? {
                opacity: [1, 1, 0],
                y: reduce ? 0 : 'calc(-100lvh + env(safe-area-inset-top) + env(safe-area-inset-bottom) + 120px)',
                scale: reduce ? 1 : 0.72,
              }
            : {
                opacity: 1,
                y: 0,
                scale: 1,
              }
        }
        transition={
          isLeaving
            ? {
                y: { duration: 0.58, ease: EASE },
                scale: { duration: 0.58, ease: EASE },
                opacity: { duration: EXIT_MS / 1000, times: [0, 0.68, 1], ease: EASE },
              }
            : { duration: 0.5, ease: EASE }
        }
      >
        <div className="mx-auto max-w-[420px] origin-left">
          {film && <p className="font-outfit text-[16px] opacity-80">{since(film.iso)}</p>}
          <p className="mt-1 line-clamp-2 font-galinoy italic text-[42px] leading-[1.05]">
            {title}
          </p>
        </div>
      </motion.div>
    </div>
  );
}