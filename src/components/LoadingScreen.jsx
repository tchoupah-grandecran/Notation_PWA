import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { THEME_COLORS } from '../constants';

const PHRASES = [
  'Silence plateau',
  'Moteur demandé',
  'Ça tourne',
  'On prépare la projection',
];

export function LoadingScreen({ isLeaving = false }) {
  const [step, setStep] = useState(0);

  // Les phrases avancent une seule fois, puis la dernière reste affichée.
  useEffect(() => {
    if (step >= PHRASES.length - 1) return undefined;
    const timer = window.setTimeout(() => setStep((value) => value + 1), 1100);
    return () => window.clearTimeout(timer);
  }, [step]);

  return (
    <div
      className="fixed inset-0 flex items-center justify-center px-8 text-center"
      style={{ background: THEME_COLORS.dark.bg, color: THEME_COLORS.dark.text }}
      role="status"
      aria-label="Chargement de ton journal"
    >
      <motion.div
        className="flex flex-col items-center gap-6"
        animate={{ opacity: isLeaving ? 0 : 1 }}
        transition={{ duration: 0.4 }}
        aria-hidden="true"
      >
        {/* Voyant de tournage */}
        <motion.span
          className="h-2 w-2 rounded-full bg-red-500"
          animate={{ opacity: [1, 0.25, 1] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        />
        <div className="flex h-10 items-center">
          <AnimatePresence mode="wait">
            <motion.p
              key={step}
              className="font-galinoy italic text-[28px] leading-none"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              {PHRASES[step]}
            </motion.p>
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}