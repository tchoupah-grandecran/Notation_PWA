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
  const p = Math.max(0, Math.min(1, progress));

  // Chaque lame est une pièce rigide (opaque) qui pivote autour de son axe fixe.
  // Rayon du cercle de pivots autour du centre optique (CX, CY).
  const pivotRadius = 250;

  // Lame rigide dans son repère local (origine = axe de rotation).
  // Le bord supérieur/gauche est concave vers le centre de l'iris ; le corps est large et opaque.
  const bladePath =
    'M -420 -90 ' +
    'L 180 -90 ' +
    'Q 340 -18 460 120 ' +
    'Q 560 235 620 420 ' +
    'L 220 690 ' +
    'L -420 690 ' +
    'Z';

  // Angle de rotation rigide :
  // - p = 0 : lames refermées au centre (aucun jour)
  // - p = 1 : lames pivotées vers l'extérieur pour dégager l'écran
  const closedOffset = -126;
  const openSwing = 58;

  // Rayon de l'ouverture centrale (0 = fermé, > 0 = ouvert) pour le masquage propre de la couture cyclique
  const apertureRadius = p * 540;

  return (
    <svg
      className="absolute inset-0 h-full w-full"
      viewBox="0 0 390 844"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        {/* Dégradés opaques calés sur le fondu (#070505) avec un léger relief de lame */}
        <linearGradient id={`${id}-blade-grad`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#070505" />
          <stop offset="38%" stopColor="#161315" />
          <stop offset="72%" stopColor="#262225" />
          <stop offset="100%" stopColor="#0b090a" />
        </linearGradient>

        {/* Ombre portée nette (opaque) projetée par la lame suivante sur l'arête */}
        <linearGradient id={`${id}-seam-shadow`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#000000" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </linearGradient>

        {/* Masque de l'ouverture centrale (évite toute fuite aux bords en fin d'ouverture) */}
        <clipPath id={`${id}-viewport-clip`}>
          <rect x="-400" y="-400" width="1190" height="1644" />
        </clipPath>
      </defs>

      {/* Fond plein opaque garantissant qu'aucun pixel extérieur ne passe */}
      {p < 0.999 && (
        <rect
          x="-400"
          y="-400"
          width="1190"
          height="1644"
          fill="#070505"
          opacity={p === 0 ? 1 : 0}
        />
      )}

      {/* Groupe centré exactement sur l'axe optique (CX, CY) */}
      <g transform={`translate(${CX} ${CY})`}>
        {Array.from({ length: BLADE_COUNT }, (_, i) => {
          const slotDeg = i * (360 / BLADE_COUNT);
          const rad = (slotDeg * Math.PI) / 180;

          // Axe fixe de la lame (pas de translation animée : rotation pure)
          const ax = Math.cos(rad) * pivotRadius;
          const ay = Math.sin(rad) * pivotRadius;
          const rot = slotDeg + closedOffset + p * openSwing;

          // Légère variation de teinte par lame (toujours dans la famille #070505 -> #282427)
          const shadeShift = (i % 2 === 0 ? 1 : -1) * 0.04;
          const bladeFill = i % 3 === 0 ? '#120f11' : i % 3 === 1 ? '#1b1719' : '#151214';

          return (
            <g
              key={i}
              transform={`translate(${ax.toFixed(2)} ${ay.toFixed(2)}) rotate(${rot.toFixed(2)})`}
            >
              {/* Lame opaque */}
              <path
                d={bladePath}
                fill={bladeFill}
                stroke="#070505"
                strokeWidth="2"
              />
              {/* Dégradé directionnel opaque sur la lame */}
              <path
                d={bladePath}
                fill={`url(#${id}-blade-grad)`}
                fillOpacity={0.55 + shadeShift}
              />
              {/* Arête franche (sans transparence) pour séparer les lames */}
              <path
                d="M -420 -90 L 180 -90 Q 340 -18 460 120 Q 560 235 620 420"
                fill="none"
                stroke="#2f2a2d"
                strokeWidth="1.5"
              />
              {/* Bande d'ombre portée le long de l'arête intérieure */}
              <path
                d="M -420 -90 L 180 -90 Q 340 -18 460 120"
                fill="none"
                stroke="#070505"
                strokeWidth="10"
              />
            </g>
          );
        })}

        {/* Anneau de recouvrement central opaque uniquement quand l'iris est fermé (p = 0) */}
        {p === 0 && (
          <circle
            cx="0"
            cy="0"
            r="140"
            fill="#070505"
          />
        )}

        {/* Découpe circulaire finale si tu veux un bord net en fin d'ouverture */}
        {p > 0 && apertureRadius < 540 && (
          <circle
            cx="0"
            cy="0"
            r={apertureRadius}
            fill="none"
          />
        )}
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