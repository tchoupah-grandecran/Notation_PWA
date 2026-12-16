import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, Plus, X } from 'lucide-react';
import FilmPicker from './FilmPicker';
import RankingPreview from './RankingPreview';
import { buildSlidePlan, findFilm, getPosterUrl, getYearFilms, getYears, rankOf } from './rankingData';
import { emptyDraft, loadDraft, saveDraft } from './rankingStorage';
import '../../Studio.css';

const LISTS = { top: 'TOP', down: 'DOWN' };
const iconButton = 'grid h-9 w-9 place-items-center rounded-full bg-white/5 disabled:opacity-25';

export default function YearlyRankingTool({ historyData = [], onBack }) {
  const [chosenYear, setChosenYear] = useState(null);
  const [list, setList] = useState('top');
  const [pickerSlot, setPickerSlot] = useState(null);
  const [cache, setCache] = useState({});
  const [saveFailed, setSaveFailed] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const years = useMemo(() => getYears(historyData), [historyData]);
  const now = new Date().getFullYear();
  const year = chosenYear ?? (years.includes(now) ? now : years[0] ?? now);
  const films = useMemo(() => getYearFilms(historyData, year), [historyData, year]);

  const draftOf = (name) => cache[`${year}:${name}`] ?? loadDraft(year, name);
  const draft = draftOf(list);
  const other = list === 'top' ? 'down' : 'top';
  const plan = buildSlidePlan(draft.slots, films, list);

  const update = (patch) => {
    const next = { ...draft, ...patch };
    setCache((c) => ({ ...c, [`${year}:${list}`]: next }));
    setSaveFailed(!saveDraft(year, list, next));
  };
  const setSlot = (index, value) => update({ slots: draft.slots.map((s, i) => (i === index ? value : s)) });
  const swap = (a, b) => {
    const slots = [...draft.slots];
    [slots[a], slots[b]] = [slots[b], slots[a]];
    update({ slots });
  };

  const usedBy = (film) => {
    const has = (name) => draftOf(name).slots.some((s) => findFilm(films, s) === film);
    if (has(list)) return 'déjà placé';
    return has(other) ? `dans le ${LISTS[other]}` : '';
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0C0C0E] pb-24 text-[#F0EEF5]">
      <header className="sticky top-0 z-[110] flex items-center justify-between border-b border-white/10 bg-[#0C0C0E]/90 px-6 pb-4 pt-[calc(env(safe-area-inset-top)+1rem)] backdrop-blur-xl">
        <button type="button" onClick={onBack} aria-label="Retourner à l’Atelier" className="grid h-11 w-11 place-items-center rounded-full bg-white/5"><ChevronLeft size={20} /></button>
        <h2 className="font-galinoy text-xl italic">TOP / DOWN</h2>
        <select value={year} onChange={(e) => setChosenYear(Number(e.target.value))} aria-label="Année" className="rounded-xl border border-white/10 bg-[#17171A] px-2 py-2 font-outfit text-sm">
          {(years.length ? years : [year]).map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </header>

      <main className="mx-auto w-full max-w-[640px] space-y-3 px-4 pt-4 font-outfit">
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-white/5 p-1">
          {Object.entries(LISTS).map(([name, label]) => (
            <button key={name} type="button" aria-pressed={list === name} onClick={() => setList(name)} className={`rounded-xl py-3 text-sm font-bold ${list === name ? 'bg-white text-black' : 'text-white/60'}`}>{label}</button>
          ))}
        </div>
        <p className="text-sm text-white/50">{films.length} films différents vus en {year}.</p>
        {saveFailed && <p role="alert" className="text-sm text-red-400">Sauvegarde impossible sur cet appareil.</p>}

        <ol className="space-y-2">
          {draft.slots.map((slot, i) => {
            const film = findFilm(films, slot);
            const rank = rankOf(i, list, films.length);
            if (rank < 1) return null;
            return (
              <li key={i} className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                <div className="flex items-center gap-3">
                  <span className="w-10 shrink-0 text-center font-galinoy text-2xl italic text-[var(--theme-accent)]">{rank}</span>
                  <button type="button" onClick={() => setPickerSlot(i)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    {film?.affiche ? <img src={getPosterUrl(film.affiche)} alt="" className="h-16 w-11 rounded object-cover" /> : <span className="grid h-16 w-11 shrink-0 place-items-center rounded bg-white/5"><Plus size={16} /></span>}
                    <span className="truncate text-sm font-semibold">{film ? film.titre : slot ? 'Film introuvable' : 'Choisir un film'}</span>
                  </button>
                </div>
                {slot && (
                  <>
                    <textarea value={slot.comment} rows={2} maxLength={i < 2 ? 180 : 90} onChange={(e) => setSlot(i, { ...slot, comment: e.target.value })} placeholder="Commentaire (facultatif)" aria-label={`Commentaire du numéro ${rank}`} className="w-full resize-none rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-base outline-none focus:border-[var(--theme-accent)]" />
                    <div className="flex justify-end gap-2">
                      <button type="button" className={iconButton} disabled={i === 0} onClick={() => swap(i, i - 1)} aria-label="Monter"><ArrowUp size={15} /></button>
                      <button type="button" className={iconButton} disabled={i === draft.slots.length - 1} onClick={() => swap(i, i + 1)} aria-label="Descendre"><ArrowDown size={15} /></button>
                      <button type="button" className={iconButton} onClick={() => setSlot(i, null)} aria-label="Retirer"><X size={15} /></button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ol>

        <label className="block text-sm text-white/60">Texte de la slide finale
          <input value={draft.cta} maxLength={90} onChange={(e) => update({ cta: e.target.value })} className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-base text-white" />
        </label>
        <button type="button" disabled={plan.count < 2} onClick={() => setShowPreview(true)} className="w-full rounded-2xl bg-white py-4 text-sm font-bold text-black disabled:opacity-40">
          {plan.count < 2 ? 'Choisis au moins 2 films' : 'Préparer le carrousel'}
        </button>
        <button type="button" onClick={() => window.confirm(`Vider le ${LISTS[list]} ${year} ?`) && update(emptyDraft())} className="w-full rounded-2xl border border-white/10 py-3 text-sm text-white/50">Réinitialiser le {LISTS[list]}</button>
      </main>

      {showPreview && <RankingPreview plan={plan} list={list} year={year} cta={draft.cta} onClose={() => setShowPreview(false)} />}

      {pickerSlot !== null && (
        <FilmPicker films={films} list={list} usedBy={usedBy} onClose={() => setPickerSlot(null)}
          onPick={(film) => { setSlot(pickerSlot, { tmdbId: film.tmdbId, titleKey: film.titleKey, comment: '' }); setPickerSlot(null); }} />
      )}
    </div>
  );
}