import { useCallback, useEffect, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

const keyFor = (id) => `grandecran_premiers_pas_${id}`;
const write = (id, data) => {
  try { localStorage.setItem(keyFor(id), JSON.stringify(data)); } catch { /* stockage indisponible */ }
};

export function usePremiersPas(spreadsheetId) {
  const [state, setState] = useState({ id: '', data: null });

  useEffect(() => {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(keyFor(spreadsheetId))); } catch { /* ignore */ }
    setState({ id: spreadsheetId, data });
  }, [spreadsheetId]);

  const save = useCallback((data) => {
    write(spreadsheetId, data);
    setState({ id: spreadsheetId, data });
  }, [spreadsheetId]);

  const data = state.id === spreadsheetId ? state.data : null;
  const start = useCallback(() => save({ bilan: false, folded: false }), [save]);
  return { data, save, start };
}

export function PremiersPas({ data, hasFilm, hasPricing, onRate, onBilan, onPricing, onToggle }) {
  const steps = [
    ['Noter un premier film', hasFilm, onRate],
    ['Découvrir ton Bilan', data?.bilan, onBilan],
    ['Vérifier tes tarifs', hasPricing, onPricing],
  ];
  if (!data || steps.every(([, done]) => done)) return null;

  return (
    <section aria-label="Premiers pas" className="px-5 pb-6 pt-12">
      <div className="film-ticket-cut bg-[var(--theme-surface)] px-5 pb-6 pt-3">
        <button type="button" onClick={onToggle} aria-expanded={!data.folded} className="flex min-h-11 w-full items-center justify-between">
          <span className="font-galinoy text-[26px] italic">Premiers pas</span>
          <ChevronDown size={18} className={data.folded ? '' : 'rotate-180'} aria-hidden="true" />
        </button>
        {!data.folded && steps.map(([label, done, action]) => (
          <button key={label} type="button" onClick={action} disabled={Boolean(done)} className="flex min-h-12 w-full items-center gap-3 border-t border-[var(--theme-border)] text-left text-[14px]">
            <span className={`grid h-[22px] w-[22px] place-items-center rounded-full border border-[var(--theme-accent)] ${done ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]' : ''}`}>
              {done && <Check size={13} aria-hidden="true" />}
            </span>
            <span className={done ? 'line-through opacity-50' : ''}>{label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}