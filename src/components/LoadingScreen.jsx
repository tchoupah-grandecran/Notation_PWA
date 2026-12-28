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
  const days = Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - new Date(y, m - 1, d)) / 86400000);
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
    return () => { html.style.backgroundColor = previous; };
  }, []);

  return (
    <div
      className="fixed left-0 top-0 z-[99999] w-full overflow-hidden text-[#f4eee4]"
      style={{ height: '100lvh', pointerEvents: isLeaving ? 'none' : 'auto' }}
      role="status"
      aria-label="Chargement de ton journal"
    >
      {/* Plein écran : le dernier souvenir */}
      <motion.div
        className="absolute inset-0 overflow-hidden"
        style={{ background: BG }}
        animate={{ opacity: isLeaving ? 0 : 1 }}
        transition={{ duration: 0.4 }}
      >
        {film && (
          <motion.div
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: ready ? 1 : 0, scale: reduce ? 1 : isLeaving ? 1.12 : 1.04 }}
            transition={{ opacity: { duration: 0.2 }, scale: { duration: isLeaving ? 0.4 : 2.5, ease: EASE } }}
          >
            {/* La même affiche, floutée, remplit tout l'écran sans rogner la vraie */}
            <img src={film.affiche} alt="" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-2xl" />
            <img
              src={film.affiche}
              alt=""
              onLoad={() => setReady(true)}
              className="absolute inset-x-0 top-0 aspect-[2/3] w-full object-cover"
              style={{
                maskImage: 'linear-gradient(#000 75%, transparent)',
                WebkitMaskImage: 'linear-gradient(#000 75%, transparent)',
              }}
            />
          </motion.div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#070505] via-[#070505]/80 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 px-6" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 32px)' }}>
          {film && <p className="font-outfit text-[17px] opacity-80">{since(film.iso)}</p>}
          <p className="mt-1 font-galinoy italic text-[44px] leading-[1.05] line-clamp-3">
            {film?.titre || 'Grand Écran'}
          </p>
        </div>
      </motion.div>

      {/* Le souvenir se range en haut et reste lisible pendant qu'on utilise l'appli */}
      {isLeaving && (film || hasPending) && (
        <motion.div
          className="absolute left-4 right-4 mx-auto flex max-w-[420px] items-center gap-3 rounded-2xl p-2.5 pr-4 shadow-2xl"
          style={{ top: 'calc(env(safe-area-inset-top) + 8px)', background: BG }}
          initial={{ opacity: 0, y: reduce ? 0 : 24 }}
          animate={{ opacity: [0, 1, 1, 0], y: 0 }}
          transition={{
            opacity: { duration: EXIT_MS / 1000, times: [0, 0.12, 0.85, 1] },
            y: { duration: 0.45, ease: EASE },
          }}
        >
          {film && <img src={film.affiche} alt="" className="h-16 w-11 shrink-0 rounded-lg object-cover" />}
          <div className="min-w-0">
            <p className="font-galinoy italic text-[22px] leading-tight truncate">
              {hasPending ? 'Et aujourd’hui ?' : film.titre}
            </p>
            {film && (
              <p className="font-outfit text-[13px] opacity-70 truncate">
                {hasPending ? `${since(film.iso)} : ${film.titre}` : since(film.iso)}
              </p>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}