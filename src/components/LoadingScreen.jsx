import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { readLastSeenFilm } from '../utils/lastSeenFilm';

export const EXIT_MS = 700;
const BG = '#070505';
const PAPER = '#f4eee4';
const S = EXIT_MS / 1000;

/* Quarts de cercle en haut du talon, pour répondre à ceux de l'affiche */
const STUB_MASK = [
  'radial-gradient(circle at 0 0, transparent 12px, #000 12.5px) left / 51% 100% no-repeat',
  'radial-gradient(circle at 100% 0, transparent 12px, #000 12.5px) right / 51% 100% no-repeat',
].join(', ');

export function LoadingScreen({ isLeaving = false, hasPending = false }) {
  const [film] = useState(readLastSeenFilm);
  const [posterReady, setPosterReady] = useState(false);
  const reduce = useReducedMotion();
  const move = isLeaving && !reduce;

  useEffect(() => {
    const html = document.documentElement;
    const previous = html.style.backgroundColor;
    html.style.backgroundColor = BG;
    return () => { html.style.backgroundColor = previous; };
  }, []);

  return (
    <motion.div
      className="fixed left-0 top-0 z-[99999] w-full overflow-hidden"
      style={{
        height: '100lvh', // tout l'écran, y compris sous l'indicateur d'accueil
        background: BG,
        color: PAPER,
        pointerEvents: isLeaving ? 'none' : 'auto',
      }}
      animate={{ opacity: isLeaving ? 0 : 1 }}
      transition={{ duration: S * 0.3, delay: isLeaving ? S * 0.7 : 0 }}
      role="status"
      aria-label="Chargement de ton journal"
    >
      <div
        className="flex h-full flex-col items-center justify-center"
        style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {/* Le billet : avec séance à noter il s'envole, sinon il rejoint le journal */}
        <motion.div
          style={{ width: 'min(66vw, 280px, 34vh)', rotate: -1.4 }}
          animate={move
            ? hasPending
              ? { y: -60, scale: 0.94, opacity: 0 }
              : { y: 90, scale: 0.6, opacity: 0 }
            : { y: 0, scale: 1, opacity: 1 }}
          transition={{ duration: S * 0.55, delay: S * 0.2, ease: [0.5, 0, 0.2, 1] }}
        >
          <div className="ticket-top w-full overflow-hidden rounded-t-[14px] bg-[#1b1514]">
            {film && (
              <img
                src={film.affiche}
                alt=""
                onLoad={() => setPosterReady(true)}
                className="h-full w-full object-cover transition-opacity duration-150"
                style={{ opacity: posterReady ? 1 : 0 }}
              />
            )}
          </div>

          {/* Le talon se déchire en premier */}
          <motion.div
            className="flex h-[92px] flex-col items-center justify-center rounded-b-[14px] px-4 text-center"
            style={{ background: PAPER, color: BG, mask: STUB_MASK, WebkitMask: STUB_MASK, originX: 0 }}
            animate={move ? { rotate: 7, y: 22 } : { rotate: 0, y: 0 }}
            transition={{ duration: S * 0.35, ease: [0.3, 1.4, 0.6, 1] }}
          >
            {film && <p className="font-outfit text-[12px] opacity-60">La dernière fois</p>}
            <p className="font-galinoy italic text-[23px] leading-tight line-clamp-2">
              {film?.titre || 'Grand Écran'}
            </p>
          </motion.div>
        </motion.div>
      </div>

      {isLeaving && (
        <motion.p
          className="absolute inset-x-6 text-center font-galinoy italic text-[32px]"
          style={{ top: hasPending ? '46%' : '30%' }}
          initial={{ opacity: 0, y: reduce ? 0 : 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: S * 0.25, delay: S * 0.2 }}
        >
          {hasPending ? 'Et aujourd’hui ?' : 'Tes souvenirs t’attendent'}
        </motion.p>
      )}
    </motion.div>
  );
}