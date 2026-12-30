import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { readSplashPool } from '../utils/splashFilm';

const BG = '#070505';
export const EXIT_MS = 1050;
const CYCLE_MS = 4400; // temps total par film (in + lecture + out)
const FADE_SEC = 0.65; // fondu noir in/out entre films
const EASE_SOFT = [0.22, 1, 0.36, 1];
const EASE_OUT_EXPO = [0.19, 1, 0.22, 1];

function since(iso) {
  const [y, m, d] = String(iso || '').slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return '';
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
  const pool = useMemo(() => readSplashPool(), []);
  const [index, setIndex] = useState(0);
  const [brokenIds, setBrokenIds] = useState(() => new Set());
  const reduce = useReducedMotion();

  const usablePool = useMemo(
    () => pool.filter((item, i) => item?.affiche && !brokenIds.has(item.affiche ?? i)),
    [pool, brokenIds]
  );

  const film = usablePool[index % Math.max(usablePool.length, 1)] ?? null;
  const canCycle = usablePool.length > 1 && !isLeaving && !reduce;

  useEffect(() => {
    const html = document.documentElement;
    const previous = html.style.backgroundColor;
    html.style.backgroundColor = BG;
    return () => {
      html.style.backgroundColor = previous;
    };
  }, []);

  useEffect(() => {
    if (!canCycle) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % usablePool.length);
    }, CYCLE_MS);
    return () => window.clearInterval(timer);
  }, [canCycle, usablePool.length]);

  const title = hasPending ? 'Et aujourd’hui ?' : film?.titre || 'Grand Écran';
  const exitSec = EXIT_MS / 1000;
  const slideKey = film ? `${film.affiche}-${index}` : 'fallback';

  return (
    <div
      className="fixed inset-0 z-[99999] overflow-hidden text-[#f4eee4]"
      style={{ height: '100lvh', pointerEvents: 'none', backgroundColor: BG }}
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

      {/* Enchaînement avec fondu vers #070505 entre chaque affiche */}
      <AnimatePresence mode="wait">
        {film && (
          <motion.div
            key={slideKey}
            className="pointer-events-none absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: isLeaving ? 0 : 1 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: reduce ? 0.15 : isLeaving ? exitSec : FADE_SEC,
              ease: isLeaving ? EASE_OUT_EXPO : EASE_SOFT,
            }}
          >
            {/* Écho chromatique */}
            <motion.div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[66%] overflow-hidden will-change-[transform,opacity]"
              style={{
                maskImage: 'linear-gradient(to bottom, transparent 0%, #000 32%, #000 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, #000 32%, #000 100%)',
              }}
              initial={{ opacity: 0, scale: reduce ? 1 : 1.05, y: 0 }}
              animate={{
                opacity: isLeaving ? 0 : 0.92,
                scale: reduce ? 1 : isLeaving ? 1.14 : 1.08,
                y: reduce ? 0 : isLeaving ? -14 : -4,
              }}
              exit={{ opacity: 0, scale: reduce ? 1 : 1.11 }}
              transition={
                isLeaving
                  ? {
                      opacity: { duration: reduce ? 0.15 : exitSec, delay: 0.12, ease: EASE_OUT_EXPO },
                      scale: { duration: reduce ? 0.15 : exitSec, ease: EASE_SOFT },
                      y: { duration: reduce ? 0.15 : exitSec, ease: EASE_SOFT },
                    }
                  : { duration: CYCLE_MS / 1000, ease: EASE_SOFT }
              }
            >
              <img
                src={film.affiche}
                alt=""
                aria-hidden="true"
                onError={() =>
                  setBrokenIds((prev) => new Set(prev).add(film.affiche))
                }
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

            {/* Affiche full-width collée en haut */}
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
                opacity: isLeaving ? 0 : 1,
                scale: reduce ? 1 : isLeaving ? 1.04 : 1,
                y: reduce ? 0 : isLeaving ? -10 : 0,
              }}
              exit={{ opacity: 0, scale: reduce ? 1 : 1.02 }}
              transition={{
                duration: reduce ? 0.15 : isLeaving ? 0.72 : FADE_SEC,
                delay: !reduce && isLeaving ? 0.06 : 0,
                ease: isLeaving ? EASE_OUT_EXPO : EASE_SOFT,
              }}
            >
              <img
                src={film.affiche}
                alt=""
                onError={() =>
                  setBrokenIds((prev) => new Set(prev).add(film.affiche))
                }
                className="h-full w-full object-cover object-top"
              />
            </motion.div>

            {/* Cartel bas (date relative + titre) */}
            <motion.div
              className="pointer-events-none absolute inset-x-0 bottom-0 px-6 will-change-[transform,opacity]"
              style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 32px)' }}
              initial={{ opacity: 0, y: reduce ? 0 : 8 }}
              animate={{
                opacity: isLeaving ? 0 : 1,
                y: reduce ? 0 : isLeaving ? -8 : 0,
              }}
              exit={{ opacity: 0, y: reduce ? 0 : -6 }}
              transition={{
                duration: reduce ? 0.15 : isLeaving ? 0.48 : 0.45,
                ease: isLeaving ? EASE_OUT_EXPO : EASE_SOFT,
              }}
            >
              {!hasPending && <p className="font-outfit text-[16px] opacity-80">{since(film.iso)}</p>}
              <p className="mt-1 line-clamp-2 font-galinoy italic text-[35px] leading-[1.05]">
                {title}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fallback cartel si le pool est vide */}
      {!film && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 px-6"
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 32px)' }}
        >
          <p className="mt-1 line-clamp-2 font-galinoy italic text-[35px] leading-[1.05]">
            {title}
          </p>
        </div>
      )}
    </div>
  );
}