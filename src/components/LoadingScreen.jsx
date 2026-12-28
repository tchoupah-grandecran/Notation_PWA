import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { readLastSeenFilm } from '../utils/lastSeenFilm';

const SLOW_AFTER = 3000;

export function LoadingScreen({ isLeaving = false, hasPending = false, pendingTitle = '', style }) {
  const [film] = useState(readLastSeenFilm);
  const [posterReady, setPosterReady] = useState(false);
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsSlow(true), SLOW_AFTER);
    return () => window.clearTimeout(timer);
  }, []);

  // Film à noter : l'affiche s'efface pour laisser place à la question.
  // Sinon : elle s'éclaire, on entre dans les souvenirs.
  const posterOpacity = !posterReady ? 0 : !isLeaving ? 0.55 : hasPending ? 0 : 1;

  let caption = null;
  if (isLeaving && hasPending) {
    caption = { small: 'Et aujourd’hui ?', title: pendingTitle };
  } else if (isLeaving) {
    caption = { small: '', title: 'Place aux souvenirs' };
  } else if (isSlow) {
    caption = { small: '', title: 'Moteur demandé…' };
  } else if (film && posterReady) {
    caption = { small: 'La dernière fois', title: film.titre };
  }

  return (
    <div
      className="fixed inset-0 overflow-hidden"
      style={style}
      role="status"
      aria-label="Chargement de ton journal"
    >
      {/* Halo du projecteur */}
      <motion.div
        className="absolute inset-0"
        style={{ background: 'radial-gradient(circle at 50% 42%, color-mix(in srgb, var(--theme-accent) 16%, transparent), transparent 62%)' }}
        initial={{ opacity: 0, scale: 1.3 }}
        animate={{ opacity: isLeaving ? 0 : 1, scale: 1 }}
        transition={{ duration: 0.8, delay: isLeaving ? 0.8 : 0 }}
      />

      <motion.div
        className="relative flex h-full flex-col items-center justify-center gap-6 px-8 text-center"
        animate={{ opacity: isLeaving ? 0 : 1 }}
        transition={{ duration: 0.3, delay: isLeaving ? 0.85 : 0 }}
      >
        {film && (
          <motion.img
            src={film.affiche}
            alt=""
            className="aspect-[2/3] w-[46vw] max-w-[220px] rounded-md object-cover"
            onLoad={() => setPosterReady(true)}
            initial={{ opacity: 0 }}
            animate={{ opacity: posterOpacity, scale: isLeaving && !hasPending ? 1.05 : 1 }}
            transition={{ duration: 0.45 }}
          />
        )}
        <div className="min-h-[64px]">
          {caption && (
            <motion.div key={caption.title} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
              {caption.small && <p className="font-outfit text-[13px] opacity-60">{caption.small}</p>}
              <p className="font-galinoy italic text-[26px] leading-tight mt-1">{caption.title}</p>
            </motion.div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

// Ouverture en halo sur la page, une fois le chargement terminé.
export function CurtainReveal({ color }) {
  const reduceMotion = useReducedMotion();
  const [isOpen, setIsOpen] = useState(false);
  if (isOpen || reduceMotion) return null;

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center overflow-hidden pointer-events-none" aria-hidden="true">
      <motion.div
        className="flex-shrink-0 rounded-full"
        style={{ boxShadow: `0 0 60px 200vmax ${color}` }}
        initial={{ width: 0, height: 0 }}
        animate={{ width: '160vmax', height: '160vmax' }}
        transition={{ duration: 0.7, ease: [0.65, 0, 0.35, 1] }}
        onAnimationComplete={() => setIsOpen(true)}
      />
    </div>
  );
}