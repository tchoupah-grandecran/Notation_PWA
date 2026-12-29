import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { readLastSeenFilm } from '../utils/lastSeenFilm';

const BG = '#070505';
export const EXIT_MS = 1050;
const EASE_SOFT = [0.22, 1, 0.36, 1];
const EASE_OUT_EXPO = [0.19, 1, 0.22, 1];

function since(iso) {
  const [y, m, d] = String(iso || '').slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return 'La dernière fois';
  const today = new Date();
  const days = Math.round(
    (new Date(today.getFullYear(), today.getMonth(), today.getDate()) - new Date(y, m - 1, d)) / 86400000
  );
  if (days <= 0) return 'Ta dernière notation · aujourd’hui';
  if (days === 1) return 'Ta dernière notation · hier';
  if (days < 31) return `Ta dernière notation · il y a ${days} jours`;
  if (days < 365) return `Ta dernière notation · il y a ${Math.floor(days / 30.4) || 1} mois`;
  return days < 730 ? 'Ta dernière notation · il y a un an' : `Ta dernière notation · il y a ${Math.floor(days / 365)} ans`;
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
  const exitSec = EXIT_MS / 1000;

  return (
    <div
      className="fixed inset-0 z-[99999] overflow-hidden text-[#f4eee4]"
      style={{ height: '100lvh', pointerEvents: 'none' }}
      role="status"
      aria-label="Chargement de ton journal"
    >
      {/* Voile sombre de base : libère l'appli progressivement */}
      <motion.div
        className="absolute inset-0 will-change-[opacity]"
        style={{ background: BG, pointerEvents: isLeaving ? 'none' : 'auto' }}
        initial={{ opacity: 1 }}
        animate={{ opacity: isLeaving ? 0 : 1 }}
        transition={{
          duration: reduce ? 0.15 : isLeaving ? 0.55 : 0.35,
          ease: EASE_SOFT,
        }}
      />

      {/* Écho chromatique : rémanence continue jusqu'à EXIT_MS */}
      {film && (
        <motion.div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[66%] overflow-hidden will-change-[transform,opacity]"
          style={{
            maskImage: 'linear-gradient(to bottom, transparent 0%, #000 32%, #000 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, #000 32%, #000 100%)',
          }}
          initial={{ opacity: 0 }}
          animate={{
            opacity: isLeaving ? 0 : ready ? 0.92 : 0.2,
            scale: reduce ? 1 : isLeaving ? 1.14 : 1.05,
            y: reduce ? 0 : isLeaving ? -14 : 0,
          }}
          transition={
            isLeaving
              ? {
                opacity: {
                  duration: reduce ? 0.15 : exitSec,
                  delay: reduce ? 0 : 0.12,
                  ease: EASE_OUT_EXPO,
                },
                scale: { duration: reduce ? 0.15 : exitSec, ease: EASE_SOFT },
                y: { duration: reduce ? 0.15 : exitSec, ease: EASE_SOFT },
              }
              : { duration: 0.55, ease: EASE_SOFT }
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

      {/* Affiche full-width collée en haut : fondu plus long et plus doux */}
      {film && (
        <motion.div
          className="pointer-events-none absolute inset-x-0 top-0 h-[82%] overflow-hidden will-change-[transform,opacity]"
          style={{
            maskImage:
              'linear-gradient(to bottom, #000 0%, #000 70%, rgba(0,0,0,0.45) 88%, transparent 100%)',
            WebkitMaskImage:
              'linear-gradient(to bottom, #000 0%, #000 70%, rgba(0,0,0,0.45) 88%, transparent 100%)',
          }}
          initial={{ opacity: 0, scale: reduce ? 1 : 1.03 }}
          animate={{
            opacity: isLeaving ? 0 : ready ? 1 : 0.35,
            scale: reduce ? 1 : isLeaving ? 1.04 : 1,
            y: reduce ? 0 : isLeaving ? -10 : 0,
          }}
          transition={{
            duration: reduce ? 0.15 : isLeaving ? 0.72 : 0.55,
            delay: !reduce && isLeaving ? 0.06 : 0,
            ease: isLeaving ? EASE_OUT_EXPO : EASE_SOFT,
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

      {/* Cartel bas : s'efface en premier, sans coupure sèche */}
      <motion.div
        className="pointer-events-none absolute inset-x-0 bottom-0 px-6 will-change-[transform,opacity]"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 32px)' }}
        initial={{ opacity: 0, y: reduce ? 0 : 8 }}
        animate={{
          opacity: isLeaving ? 0 : 1,
          y: reduce ? 0 : isLeaving ? -8 : 0,
        }}
        transition={{
          duration: reduce ? 0.15 : isLeaving ? 0.48 : 0.5,
          ease: isLeaving ? EASE_OUT_EXPO : EASE_SOFT,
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