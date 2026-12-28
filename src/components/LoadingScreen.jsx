import { useEffect, useId, useState } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { readLastSeenFilm } from '../utils/lastSeenFilm';

const SLOW_AFTER = 3000;
const OPEN_DURATION = 0.75; // vitesse d'ouverture du diaphragme (secondes)
const OPEN_DELAY = 0.15;    // laisse la page s'afficher derrière avant d'ouvrir

const BLADE_COUNT = 8;
const CX = 195;
const CY = 422;

/* ─── Diaphragme : progress 0 = fermé, 1 = ouvert ─────────────────── */
function Iris({ progress = 0 }) {
  const id = useId().replace(/:/g, '');
  const clamped = Math.max(0, Math.min(1, progress));

  // Géométrie rigide d'une lame (repère local centré sur le pivot de la lame)
  // Le bord supérieur/intérieur forme l'ouverture polygonale ; l'arrière s'enroule vers l'extérieur.
  const bladePath =
    'M -24 0 ' +
    'Q 155 -28 360 118 ' +
    'Q 455 188 530 305 ' +
    'L 365 375 ' +
    'Q 225 225 32 135 ' +
    'Q -8 115 -24 0 Z';

  // Rayon du cercle de pivots autour du centre optique
  const pivotRadius = 112;
  // Angle de rotation rigide : fermé -> lames refermées vers le centre ; ouvert -> pivotées vers l'extérieur
  const baseAngle = -148;
  const openSwing = 62;

  return (
    <svg
      className="absolute inset-0 h-full w-full"
      viewBox="0 0 390 844"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        {Array.from({ length: BLADE_COUNT }, (_, i) => {
          const angleDeg = i * (360 / BLADE_COUNT);
          return (
            <linearGradient
              key={i}
              id={`${id}-blade-${i}`}
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1="0"
              x2="440"
              y2="240"
              gradientTransform={`rotate(${angleDeg})`}
            >
              {/* Teintes calées sur le fondu (#070505 / #000) avec un léger relief satiné */}
              <stop offset="0" stopColor="#070505" />
              <stop offset="0.35" stopColor="#141112" />
              <stop offset="0.72" stopColor="#232022" />
              <stop offset="1" stopColor="#090708" />
            </linearGradient>
          );
        })}

        {/* Ombre portée directionnelle d'une lame sur la suivante (sans filtre SVG coûteux) */}
        <linearGradient id={`${id}-shadow`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000000" stopOpacity="0.72" />
          <stop offset="1" stopColor="#000000" stopOpacity="0" />
        </linearGradient>
      </defs>

      <g transform={`translate(${CX} ${CY})`}>
        {Array.from({ length: BLADE_COUNT }, (_, i) => {
          const slotAngle = i * (360 / BLADE_COUNT);
          const pivotX = Math.cos((slotAngle * Math.PI) / 180) * pivotRadius;
          const pivotY = Math.sin((slotAngle * Math.PI) / 180) * pivotRadius;

          // Légère translation radiale uniquement pour dégager le champ en fin d'ouverture,
          // pendant que la rotation rigide porte l'essentiel du mouvement.
          const radialPush = clamped * 290;
          const px = pivotX + Math.cos((slotAngle * Math.PI) / 180) * radialPush;
          const py = pivotY + Math.sin((slotAngle * Math.PI) / 180) * radialPush;
          const bladeRotation = slotAngle + baseAngle + clamped * openSwing;

          return (
            <g
              key={i}
              transform={`translate(${px.toFixed(2)} ${py.toFixed(2)}) rotate(${bladeRotation.toFixed(2)})`}
            >
              {/* Lame rigide */}
              <path
                d={bladePath}
                fill={`url(#${id}-blade-${i})`}
                stroke="#050404"
                strokeWidth="1.2"
              />
              {/* Bande d'ombre portée le long du bord qui recouvre la lame adjacente */}
              <path
                d={bladePath}
                fill="none"
                stroke={`url(#${id}-shadow)`}
                strokeWidth="14"
                strokeOpacity="0.55"
              />
              {/* Micro-arête discrète sur le bord d'ouverture */}
              <path
                d="M -24 0 Q 155 -28 360 118"
                fill="none"
                stroke="#3a3638"
                strokeOpacity="0.35"
                strokeWidth="1"
              />
            </g>
          );
        })}
      </g>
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