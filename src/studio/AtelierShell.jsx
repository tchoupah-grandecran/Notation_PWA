import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import './AtelierShell.css';

export default function AtelierShell({ title, onBack, onExit, children }) {
  return (
    <div className="lab">
      <header className="lab-bar">
        {onBack && (
          <button type="button" className="lab-back" onClick={onBack} aria-label="Retour à l’accueil de l’Atelier">
            <ChevronLeft size={22} />
          </button>
        )}
        <h1>{title}</h1>
        <button type="button" className="lab-exit" onClick={onExit}>Sortir</button>
      </header>
      {children}
    </div>
  );
}

// Transition jouée à l'entrée et à la sortie de l'Atelier. Ne bloque aucun toucher.
export function AtelierLight({ active }) {
  const [effect, setEffect] = useState(null);
  const previous = useRef(active);
  useLayoutEffect(() => {
    if (previous.current === active) return;
    previous.current = active;
    setEffect(active ? 'in' : 'out');
  }, [active]);
  if (!effect) return null;
  return <div aria-hidden="true" className={`lab-light lab-light-${effect}`} onAnimationEnd={() => setEffect(null)} />;
}