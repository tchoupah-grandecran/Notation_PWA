import { useEffect, useRef, useState } from 'react';
import { EXIT_MS } from '../components/LoadingScreen';

// Filet de sécurité uniquement : on sort dès que les données sont prêtes.
const MAX_WAIT = 20000;

// Mode test : ?splash=15 dans l'adresse retient l'écran 15 s.
const TEST_SEC = Number(new URLSearchParams(window.location.search).get('splash')) || 0;

export function useBootSequence({ isAuthLoading, userToken, hasJournal, scanSettled, ready, lateScanRef }) {
  const [done, setDone] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [held, setHeld] = useState(TEST_SEC > 0);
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

  useEffect(() => {
    if (!waitingForData || !held) return undefined;
    const timer = window.setTimeout(() => setHeld(false), TEST_SEC * 1000);
    return () => window.clearTimeout(timer);
  }, [waitingForData, held]);

  const isLeaving = waitingForData && !done && !held && (ready || timedOut);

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