import { useEffect, useId, useState } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { readLastSeenFilm } from '../utils/lastSeenFilm';

const SLOW_AFTER = 3000;
const OPEN_DURATION = 0.75; // vitesse d'ouverture du diaphragme (secondes)
const OPEN_DELAY = 0.15;    // laisse la page s'afficher derrière avant d'ouvrir

const BLADE_COUNT = 8;
const CX = 195;
const CY = 422;
// Rayon du cercle d'axes fixes (assez grand pour couvrir 390x844 même en slice)
const PIVOT_RADIUS = 540;
// Rotation rigide (en degrés) de chaque lame autour de son axe : 0 = fermé, 1 = ouvert
const OPEN_SWING = 54;

/* ─── Diaphragme : progress 0 = fermé, 1 = ouvert ─────────────────── */
function Iris({ progress = 0 }) {
  const id = useId().replace(/:/g, '');
  const clamped = Math.max(0, Math.min(1, progress));

  // Lame rigide surdimensionnée en forme de volet courbe :
  // - le bord supérieur/intérieur forme la découpe d'iris
  // - l'arrière s'étend loin vers l'extérieur pour ne jamais laisser passer le fond
  const bladePath =
    'M -120 0 ' +
    'Q 260 -45 640 240 ' +
    'Q 880 425 980 760 ' +
    'L 540 1080 ' +
    'L -680 960 ' +
    'L -760 120 ' +
    'Z';

  return (
    <svg
      className="absolute inset-0 h-full w-full"
      viewBox="0 0 390 844"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        {/* Dégradés sombres alignés sur le fondu (#070505), avec un léger relief graphite */}
        {Array.from({ length: BLADE_COUNT }, (_, i) => {
          const slotAngle = i * (360 / BLADE_COUNT);
          return (
            <linearGradient
              key={i}
              id={`${id}-blade-${i}`}
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1="0"
              x2="680"
              y2="380"
              gradientTransform={`rotate(${slotAngle})`}
            >
              <stop offset="0" stopColor="#070505" />
              <stop offset="0.28" stopColor="#171416" />
              <stop offset="0.62" stopColor="#2a2629" />
              <stop offset="1" stopColor="#090708" />
            </linearGradient>
          );
        })}

        <radialGradient id={`${id}-v`} gradientUnits="userSpaceOnUse" cx={CX} cy={CY} r="560">
          <stop offset="0.35" stopColor="#070505" stopOpacity="0" />
          <stop offset="1" stopColor="#070505" stopOpacity="0.82" />
        </radialGradient>
      </defs>

      <g transform={`translate(${CX} ${CY})`}>
        {Array.from({ length: BLADE_COUNT }, (_, i) => {
          const slotAngle = i * (360 / BLADE_COUNT);
          const rad = (slotAngle * Math.PI) / 180;

          // Axe fixe de la lame (pas de translation animée -> zéro dislocation)
          const pivotX = Math.cos(rad) * PIVOT_RADIUS;
          const pivotY = Math.sin(rad) * PIVOT_RADIUS;

          // Angle de fermeture calibré pour que les 8 lames se rejoignent au centre à progress = 0
          const closedAngle = slotAngle + 132;
          const currentAngle = closedAngle + clamped * OPEN_SWING;

          return (
            <g
              key={i}
              transform={`translate(${pivotX.toFixed(2)} ${pivotY.toFixed(2)}) rotate(${currentAngle.toFixed(2)})`}
            >
              {/* Ombre portée de la lame sur la suivante */}
              <path
                d={bladePath}
                fill="none"
                stroke="#000000"
                strokeOpacity="0.55"
                strokeWidth="26"
              />
              {/* Lame rigide */}
              <path
                d={bladePath}
                fill={`url(#${id}-blade-${i})`}
                stroke="#3d383b"
                strokeOpacity="0.45"
                strokeWidth="1.2"
              />
            </g>
          );
        })}
      </g>

      {/* Vignettage raccordé au fondu, qui s'efface à l'ouverture */}
      <rect width="390" height="844" fill={`url(#${id}-v)`} opacity={1 - clamped} />
    </svg>
  );
}

/* ─── Sièges ──────────────────────────────────────────────────────── */
const ROWS = [
  { y: 40, scale: 0.72, offset: -30, top: '#5a1a1d', bottom: '#1c0809' },
  { y: 98, scale: 0.94, offset: -62, top: '#461215', bottom: '#120506' },
  { y: 176, scale: 1.24, offset: -20, top: '#2c0b0d', bottom: '#060202' },
];

function Seats() {
  const id = useId().replace(/:/g, '');
  return (
    <svg className="absolute inset-x-0 bottom-0 block w-full" viewBox="0 430 390 414" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#070505" stopOpacity="0" />
          <stop offset="1" stopColor="#070505" />
        </linearGradient>
        {ROWS.map((row, index) => (
          <linearGradient key={index} id={`${id}-${index}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={row.top} />
            <stop offset=".7" stopColor={row.bottom} />
          </linearGradient>
        ))}
      </defs>
      <rect y="430" width="390" height="156" fill={`url(#${id}-fade)`} />
      <rect y="584" width="390" height="260" fill="#070505" />
      <g transform="translate(0 500)">
        {ROWS.map((row, index) =>
          Array.from({ length: Math.floor(440 / (100 * row.scale)) + 2 }, (_, seat) => (
            <g
              key={`${index}-${seat}`}
              transform={`translate(${row.offset + seat * 100 * row.scale} ${row.y}) scale(${row.scale})`}
            >
              <path d="M12 190V36Q12 4 50 4T88 36V190Z" fill={`url(#${id}-${index})`} />
              <path d="M22 34Q24 13 50 13T78 34" fill="none" stroke="#e7a58c" strokeOpacity=".28" strokeWidth="2" />
              <path d="M24 50Q50 42 76 50" fill="none" stroke="#000" strokeOpacity=".5" strokeWidth="3" />
              <rect y="82" width="14" height="108" rx="7" fill="#100b0a" />
              <rect x="86" y="82" width="14" height="108" rx="7" fill="#100b0a" />
            </g>
          ))
        )}
      </g>
    </svg>
  );
}

/* ─── Écran de chargement ─────────────────────────────────────────── */
export function LoadingScreen({ isLeaving = false, hasPending = false }) {
  const [film] = useState(readLastSeenFilm);
  const [posterReady, setPosterReady] = useState(false);
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsSlow(true), SLOW_AFTER);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#070505] text-[#f4eee4]" role="status" aria-label="Chargement de ton journal">
      {/* Colonne limitée en largeur pour les grands écrans */}
      <div className="relative mx-auto h-full w-full max-w-[480px] overflow-hidden">
        {film && (
          <motion.div
            className="absolute inset-x-0 top-0 aspect-[2/3]"
            initial={{ opacity: 0 }}
            animate={{ opacity: posterReady ? 1 : 0 }}
            transition={{ duration: 0.3 }}
          >
            <img src={film.affiche} alt="" className="h-full w-full object-cover" onLoad={() => setPosterReady(true)} />
            <div className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-[#070505] to-transparent" />
          </motion.div>
        )}
        <Seats />
        <div
          className="absolute inset-x-0 bottom-[calc(min(100vw,480px)*0.8)] px-6 text-center"
          style={{ textShadow: '0 2px 12px #000' }}
        >
          {isSlow ? (
            <p className="font-galinoy italic text-[27px]">Moteur demandé…</p>
          ) : (
            film &&
            posterReady && (
              <>
                <p className="font-outfit text-[13px] opacity-75">La dernière fois</p>
                <p className="font-galinoy italic text-[27px] leading-tight mt-1 line-clamp-2">{film.titre}</p>
              </>
            )
          )}
        </div>
      </div>

      {/* Fondu au noir, puis le diaphragme apparaît fermé */}
      {isLeaving && (
        <>
          <motion.div
            className="absolute inset-0 bg-[#070505]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.35 }}
          />
          <motion.div
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3, delay: 0.55 }}
          >
            <Iris progress={0} />
          </motion.div>
          {hasPending && (
            <motion.p
              className="absolute inset-x-0 top-[38%] text-center font-galinoy italic text-[30px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 1, 0] }}
              transition={{ duration: 0.65, delay: 0.25, times: [0, 0.3, 0.75, 1] }}
            >
              Et aujourd’hui ?
            </motion.p>
          )}
        </>
      )}
    </div>
  );
}

/* ─── Ouverture du diaphragme sur la page ─────────────────────────── */
export function CurtainReveal() {
  const reduceMotion = useReducedMotion();
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (reduceMotion) return undefined;
    const controls = animate(0, 1, {
      delay: OPEN_DELAY,
      duration: OPEN_DURATION,
      ease: [0.45, 0, 0.2, 1],
      onUpdate: setProgress,
    });
    return () => controls.stop();
  }, [reduceMotion]);

  if (reduceMotion || progress >= 1) return null;

  return (
    <div className="fixed inset-0 z-[10000] overflow-hidden pointer-events-none" aria-hidden="true">
      <Iris progress={progress} />
    </div>
  );
}