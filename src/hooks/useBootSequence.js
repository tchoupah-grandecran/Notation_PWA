import { useEffect, useRef, useState } from 'react';
import { EXIT_MS } from '../components/LoadingScreen';

// Filet de sécurité uniquement : on sort dès que les données sont prêtes.
const MAX_WAIT = 20000;

export function useBootSequence({ isAuthLoading, userToken, hasJournal, scanSettled, ready, lateScanRef }) {
  const [done, setDone] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const scanSettledRef = useRef(scanSettled);

  const waitingForData = Boolean(userToken && hasJournal);
  const active = isAuthLoading || waitingForData;

  useEffect(() => { scanSettledRef.current = scanSettled; }, [scanSettled]);

  // Déconnexion : la prochaine connexion rejouera le chargement.
  useEffect(() => {
    if (active) return;
    setDone(false);
    setTimedOut(false);
  }, [active]);

  useEffect(() => {
    if (!waitingForData || done) return undefined;
    const timer = window.setTimeout(() => {
      // Un scan trop tardif ne doit pas faire surgir la notation.
      lateScanRef.current = !scanSettledRef.current;
      setTimedOut(true);
    }, MAX_WAIT);
    return () => window.clearTimeout(timer);
  }, [waitingForData, done, lateScanRef]);

  const isLeaving = waitingForData && !done && (ready || timedOut);

  useEffect(() => {
    if (!isLeaving) return undefined;
    const timer = window.setTimeout(() => setDone(true), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [isLeaving]);

  return {
    isBooting: isAuthLoading || (waitingForData && !done),
    isLeaving,
  };
}