import { useEffect, useId, useState } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { readLastSeenFilm } from '../utils/lastSeenFilm';

const SLOW_AFTER = 3000;
const BLADES = 8;

/* ─── Diaphragme : progress 0 = fermé, 1 = grand ouvert ───────────── */
function Iris({ from, to, delay = 0, duration, onDone }) {
  const id = useId().replace(/:/g, '');
  const [progress, setProgress] = useState(from);

  useEffect(() => {
    const controls = animate(from, to, {
      delay,
      duration,
      ease: [0.65, 0, 0.35, 1],
      onUpdate: setProgress,
      onComplete: onDone,
    });
    return () => controls.stop();
    // L'animation ne se joue qu'une fois, au montage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const radius = progress * 160;
  const step = (2 * Math.PI) / BLADES;
  const blades = Array.from({ length: BLADES }, (_, i) => {
    const corner = (index) => {
      const angle = index * step + progress * 1.1; // les lames pivotent en s'ouvrant
      const x = radius * Math.cos(angle);
      const y = radius * Math.sin(angle);
      // Prolongement du côté de l'ouverture : donne la forme de chaque lame.
      const tail = angle - step / 2 + Math.PI / 2;
      return [[x, y], [x + 400 * Math.cos(tail), y + 400 * Math.sin(tail)]];
    };
    const [start, startTail] = corner(i);
    const [end, endTail] = corner(i + 1);
    return [start, startTail, endTail, end].map((point) => point.join(',')).join(' ');
  });

  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="-100 -100 200 200" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#47474c" />
          <stop offset="0.45" stopColor="#222226" />
          <stop offset="1" stopColor="#0b0b0d" />
        </linearGradient>
      </defs>
      {blades.map((points, i) => (
        <polygon key={i} points={points} fill={`url(#${id})`} stroke="#6c6c73" strokeWidth="0.35" />
      ))}
    </svg>
  );
}

/* ─── Rangées de sièges ───────────────────────────────────────────── */
const SeatRow = ({ y, offset, fill }) => (
  <g fill={fill} stroke="rgba(221,173,128,.25)" strokeWidth="1">
    {Array.from({ length: 8 }, (_, i) => {
      const x = offset + i * 62;
      return <path key={i} d={`M${x} 140V${y + 30}Q${x + 3} ${y} ${x + 28} ${y}Q${x + 53} ${y} ${x + 56} ${y + 30}V140Z`} />;
    })}
  </g>
);

const Seats = () => (
  <svg className="absolute inset-x-0 bottom-0 h-[120px] w-full" viewBox="0 0 420 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <SeatRow y={42} offset={-40} fill="#3a2418" />
    <SeatRow y={78} offset={-9} fill="#140e0b" />
  </svg>
);

/* ─── Écran de chargement ─────────────────────────────────────────── */
export function LoadingScreen({ isLeaving = false, hasPending = false, pendingTitle = '', style }) {
  const [film] = useState(readLastSeenFilm);
  const [posterReady, setPosterReady] = useState(false);
  const [isSlow, setIsSlow] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const timer = window.setTimeout(() => setIsSlow(true), SLOW_AFTER);
    return () => window.clearTimeout(timer);
  }, []);

  const isAsking = isLeaving && hasPending;
  const posterOpacity = !posterReady || isAsking ? 0 : isLeaving ? 1 : 0.85;

  let caption = null;
  if (isAsking) caption = { small: 'Et aujourd’hui ?', title: pendingTitle };
  else if (isLeaving) caption = { small: '', title: 'Place aux souvenirs' };
  else if (isSlow) caption = { small: '', title: 'Moteur demandé…' };
  else if (film && posterReady) caption = { small: 'La dernière fois', title: film.titre };

  return (
    <div className="fixed inset-0 overflow-hidden" style={style} role="status" aria-label="Chargement de ton journal">
      <div className="relative flex h-full flex-col items-center px-4 pb-[96px] pt-[calc(env(safe-area-inset-top)+16px)] text-center">
        <div className="relative flex min-h-0 w-full flex-1 items-center justify-center">
          {film && (
            <motion.img
              src={film.affiche}
              alt=""
              className="absolute inset-0 m-auto h-full w-full object-contain"
              onLoad={() => setPosterReady(true)}
              initial={{ opacity: 0 }}
              animate={{ opacity: posterOpacity, scale: isLeaving && !hasPending ? 1.03 : 1 }}
              transition={{ duration: 0.4 }}
            />
          )}
        </div>

        {/* La question vient au centre ; les autres légendes restent sous l'affiche. */}
        <div className={isAsking
          ? 'absolute inset-0 flex items-center justify-center px-8'
          : 'flex min-h-[76px] shrink-0 items-center justify-center'}
        >
          {caption && (
            <motion.div key={caption.title} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
              {caption.small && <p className="font-outfit text-[13px] opacity-60">{caption.small}</p>}
              <p className="font-galinoy italic text-[24px] leading-tight line-clamp-2">{caption.title}</p>
            </motion.div>
          )}
        </div>
      </div>

      <Seats />

      {/* Le diaphragme se referme avant de laisser place à la page. */}
      {isLeaving && !reduceMotion && <Iris from={1} to={0} delay={0.7} duration={0.45} />}
    </div>
  );
}

// Réouverture du diaphragme sur la page, une fois le chargement terminé.
export function CurtainReveal() {
  const reduceMotion = useReducedMotion();
  const [isOpen, setIsOpen] = useState(false);
  if (isOpen || reduceMotion) return null;

  return (
    <div className="fixed inset-0 z-[10000] overflow-hidden pointer-events-none" aria-hidden="true">
      <Iris from={0} to={1} delay={0.1} duration={0.7} onDone={() => setIsOpen(true)} />
    </div>
  );
}