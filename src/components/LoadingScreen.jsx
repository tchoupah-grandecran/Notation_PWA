import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { readSplashPool } from '../utils/splashFilm';

const BG = '#070505';
export const EXIT_MS = 1050;

// Enchaînement rapide : ~450 ms par film (fondu in/out court vers #070505)
const STEP_MS = 4200; // entre 300 et 600 ms
const FADE_SEC = 0.16; // fondu noir in/out rapide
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
  const [phase, setPhase] = useState('in'); // 'in' | 'out'
  const [broken, setBroken] = useState(() => new Set());
  const reduce = useReducedMotion();

  const usablePool = useMemo(
    () => pool.filter((item) => item?.affiche && !broken.has(item.affiche)),
    [pool, broken]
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

  // Cycle rapide : fondu noir out -> changement d'affiche -> fondu in
  useEffect(() => {
    if (!canCycle) {
      setPhase('in');
      return;
    }

    const fadeMs = FADE_SEC * 1000;
    const outTimer = window.setTimeout(() => {
      setPhase('out');
    }, Math.max(80, STEP_MS - fadeMs));

    const swapTimer = window.setTimeout(() => {
      setIndex((prev) => (prev + 1) % usablePool.length);
      setPhase('in');
    }, STEP_MS);

    return () => {
      window.clearTimeout(outTimer);
      window.clearTimeout(swapTimer);
    };
  }, [canCycle, index, usablePool.length]);

  const title = hasPending ? 'Et aujourd’hui ?' : film?.titre || 'Grand Écran';
  const exitSec = EXIT_MS / 1000;

  // Opacité du contenu (affiche + écho + cartel) :
  // - en sortie : fondu direct vers 0 (pas de noir résiduel)
  // - en cycle : fondu rapide vers 0 (noir #070505 dessous) puis 1
  const contentOpacity = isLeaving ? 0 : phase === 'out' ? 0 : 1;

  return (
    <motion.div
      className="fixed inset-0 z-[99999] overflow-hidden text-[#f4eee4]"
      style={{ height: '100lvh', pointerEvents: 'none' }}
      role="status"
      aria-label="Chargement de ton journal"
      initial={{ opacity: 1 }}
      animate={{ opacity: isLeaving ? 0 : 1 }}
      transition={{
        duration: reduce ? 0.15 : isLeaving ? exitSec : 0.25,
        ease: isLeaving ? EASE_OUT_EXPO : EASE_SOFT,
      }}
    >
      {/* Fond noir unique : s'efface en même temps que l'écran à la sortie */}
      <div className="absolute inset-0" style={{ background: BG }} />

      {film && (
        <motion.div
          className="pointer-events-none absolute inset-0"
          animate={{ opacity: contentOpacity }}
          transition={{
            duration: reduce ? 0.15 : isLeaving ? exitSec * 0.85 : FADE_SEC,
            ease: isLeaving ? EASE_OUT_EXPO : EASE_SOFT,
          }}
        >
          {/* Écho chromatique */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[66%] overflow-hidden"
            style={{
              maskImage: 'linear-gradient(to bottom, transparent 0%, #000 32%, #000 100%)',
              WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, #000 32%, #000 100%)',
            }}
          >
            <img
              src={film.affiche}
              alt=""
              aria-hidden="true"
              onError={() => setBroken((prev) => new Set(prev).add(film.affiche))}
              className="h-full w-full scale-125 object-cover object-bottom saturate-150 blur-3xl"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(7,5,5,0.04) 0%, rgba(7,5,5,0.34) 62%, #070505 100%)',
              }}
            />
          </div>

          {/* Affiche full-width */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[82%] overflow-hidden"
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
              onError={() => setBroken((prev) => new Set(prev).add(film.affiche))}
              className="h-full w-full object-cover object-top"
            />
          </div>

          {/* Cartel bas */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 px-6"
            style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 32px)' }}
          >
            {!hasPending && <p className="font-outfit text-[16px] opacity-80">{since(film.iso)}</p>}
            <p className="mt-1 line-clamp-2 font-galinoy italic text-[35px] leading-[1.05]">
              {title}
            </p>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}