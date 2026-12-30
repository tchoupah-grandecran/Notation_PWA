import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { readSplashPool } from '../utils/splashFilm';

const BG = '#070505';
const EXIT_DELAY_SEC = 0.15; // laisse l'application s'afficher dessous
const EXIT_FADE_SEC = 0.6; // dissolution vers l'application
const EXIT_TEXT_SEC = 0.25; // le cartel part en premier
export const EXIT_MS = 800; // délai + fondu + petite marge

const STEP_MS = 3000; // durée entre deux affiches
const FIRST_FADE_SEC = 0.3; // apparition de la 1re affiche
const CROSS_SEC = 0.9; // fondu enchaîné
const TEXT_OUT_SEC = 0.3;
const TEXT_IN_SEC = 0.45;
const REDUCED_SEC = 0.15;
const EASE_CROSS = [0.4, 0, 0.2, 1];

const fadeMask = (stops) => {
  const gradient = `linear-gradient(to bottom, ${stops})`;
  return { maskImage: gradient, WebkitMaskImage: gradient };
};

const ECHO_MASK = fadeMask('transparent 0%, #000 32%, #000 100%');
const POSTER_MASK = fadeMask('#000 0%, #000 70%, rgba(0,0,0,0.45) 88%, transparent 100%');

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

// Fait tourner les affiches. On ne change que lorsque la suivante est chargée.
function useFilmRotation(pool, frozen) {
  const [frame, setFrame] = useState({ current: null, previous: null, step: 0, index: -1 });

  useEffect(() => {
    if (frozen) return undefined;

    let cancelled = false;
    let due = false;
    let ready = null;

    const commit = () => {
      if (cancelled || !due || !ready) return;
      setFrame((f) => ({
        current: ready.film,
        previous: f.current,
        step: f.step + 1,
        index: ready.index,
      }));
    };

    const load = (offset) => {
      if (cancelled || offset > pool.length) return;
      const index = (frame.index + offset) % pool.length;
      const film = pool[index];
      if (film.affiche === frame.current?.affiche) {
        load(offset + 1);
        return;
      }
      const image = new Image();
      image.onload = () => {
        ready = { film, index };
        commit();
      };
      image.onerror = () => load(offset + 1); // affiche indisponible : on passe
      image.src = film.affiche;
    };

    const timer = window.setTimeout(
      () => {
        due = true;
        commit();
      },
      frame.current ? STEP_MS : 0
    );
    load(1);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [frame, pool, frozen]);

  return frame;
}

// Une affiche et son halo, sur fond opaque : la nouvelle recouvre l'ancienne sans noir.
function PosterLayer({ film, duration }) {
  return (
    <motion.div
      className="absolute inset-0"
      style={{ background: BG }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration, ease: EASE_CROSS }}
    >
      {/* Écho chromatique */}
      <div className="absolute inset-x-0 bottom-0 h-[66%] overflow-hidden" style={ECHO_MASK}>
        <img
          src={film.affiche}
          alt=""
          aria-hidden="true"
          className="h-full w-full scale-125 object-cover object-bottom saturate-150 blur-3xl"
        />
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(to bottom, rgba(7,5,5,0.04) 0%, rgba(7,5,5,0.34) 62%, ${BG} 100%)`,
          }}
        />
      </div>

      {/* Affiche full-width */}
      <div className="absolute inset-x-0 top-0 h-[82%] overflow-hidden" style={POSTER_MASK}>
        <img src={film.affiche} alt="" className="h-full w-full object-cover object-top" />
      </div>
    </motion.div>
  );
}

export function LoadingScreen({ isLeaving = false, hasPending = false }) {
  const pool = useMemo(() => readSplashPool().filter((item) => item?.affiche), []);
  const { current, previous, step } = useFilmRotation(pool, isLeaving);
  const reduce = useReducedMotion();

  useEffect(() => {
    const html = document.documentElement;
    const before = html.style.backgroundColor;
    html.style.backgroundColor = BG;
    return () => {
      html.style.backgroundColor = before;
    };
  }, []);

  const layers = [
    previous && { key: step - 1, film: previous },
    current && { key: step, film: current },
  ].filter(Boolean);

  const layerSec = reduce ? REDUCED_SEC : step === 1 ? FIRST_FADE_SEC : CROSS_SEC;

  return (
    <motion.div
      className="fixed inset-0 z-[99999] overflow-hidden text-[#f4eee4]"
      style={{ height: '100lvh', pointerEvents: 'none', background: BG }}
      role="status"
      aria-label="Chargement de ton journal"
      initial={{ opacity: 1 }}
      animate={{ opacity: isLeaving ? 0 : 1 }}
      transition={
        reduce
          ? { duration: REDUCED_SEC }
          : {
              duration: isLeaving ? EXIT_FADE_SEC : 0,
              delay: isLeaving ? EXIT_DELAY_SEC : 0,
              ease: EASE_CROSS,
            }
      }
    >
      {layers.map(({ key, film }) => (
        <PosterLayer key={key} film={film} duration={layerSec} />
      ))}

      {/* Cartel bas : l'ancien texte s'efface avant l'arrivée du nouveau */}
      <motion.div
        className="absolute inset-x-0 bottom-0 px-6"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 32px)' }}
        animate={{ opacity: isLeaving ? 0 : 1 }}
        transition={{ duration: reduce ? REDUCED_SEC : EXIT_TEXT_SEC, ease: EASE_CROSS }}
      >
        <AnimatePresence mode="wait">
          {current && (
            <motion.div
              key={hasPending ? 'pending' : current.affiche}
              initial={{ opacity: 0 }}
              animate={{
                opacity: 1,
                transition: { duration: reduce ? REDUCED_SEC : TEXT_IN_SEC, ease: EASE_CROSS },
              }}
              exit={{
                opacity: 0,
                transition: { duration: reduce ? REDUCED_SEC : TEXT_OUT_SEC, ease: EASE_CROSS },
              }}
            >
              {!hasPending && (
                <p className="font-outfit text-[16px] opacity-80">{since(current.iso)}</p>
              )}
              <p className="mt-1 line-clamp-2 font-galinoy italic text-[35px] leading-[1.05]">
                {hasPending ? 'Et aujourd’hui ?' : current.titre || 'Grand Écran'}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}