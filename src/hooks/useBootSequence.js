import { useEffect, useRef, useState } from 'react';

const MIN_DURATION = 3400; // laisse le temps de lire les phrases
const MAX_WAIT = 12000;    // ne jamais rester bloqué sur un réseau lent
const FADE_DURATION = 400;

export function useBootSequence({ isAuthLoading, userToken, hasJournal, scanSettled, ready, lateScanRef }) {
  const [done, setDone] = useState(false);
  const [minElapsed, setMinElapsed] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const scanSettledRef = useRef(scanSettled);

  const waitingForData = Boolean(userToken && hasJournal);
  const active = isAuthLoading || waitingForData;

  useEffect(() => { scanSettledRef.current = scanSettled; }, [scanSettled]);

  // Déconnexion : la prochaine connexion rejouera le chargement.
  useEffect(() => {
    if (active) return;
    setDone(false);
    setMinElapsed(false);
    setTimedOut(false);
  }, [active]);

  useEffect(() => {
    if (!active) return undefined;
    const timer = window.setTimeout(() => setMinElapsed(true), MIN_DURATION);
    return () => window.clearTimeout(timer);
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

  const isLeaving = waitingForData && !done && minElapsed && (ready || timedOut);

  useEffect(() => {
    if (!isLeaving) return undefined;
    const timer = window.setTimeout(() => setDone(true), FADE_DURATION);
    return () => window.clearTimeout(timer);
  }, [isLeaving]);

  return {
    isBooting: isAuthLoading || (waitingForData && !done),
    isLeaving,
  };
}