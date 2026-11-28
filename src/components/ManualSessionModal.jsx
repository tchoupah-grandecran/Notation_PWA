import { useEffect, useRef, useState } from 'react';
import { Search, X, Heart, LoaderCircle, ImagePlus, Check } from 'lucide-react';
import { getProchainNumeroSeance, saveFilmToSheet, searchMovieByTitle } from '../api';

const todayForInput = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const toSheetDate = (value) => {
  const [year, month, day] = String(value || '').split('-');
  return year && month && day ? `${day}/${month}/${year}` : '';
};

const Field = ({ label, children, className = '' }) => (
  <label className={`block min-w-0 ${className}`}>
    <span className="mb-2 block font-outfit text-[9px] font-black uppercase tracking-[0.18em] text-[var(--theme-text-secondary)]">{label}</span>
    {children}
  </label>
);

const inputClass = 'min-h-10 w-full border-0 border-b border-[var(--theme-border)] bg-transparent px-0 py-1 font-galinoy text-[18px] text-[var(--theme-text)] outline-none transition-colors placeholder:font-outfit placeholder:text-[13px] placeholder:font-normal placeholder:text-[var(--theme-text-secondary)] focus:border-[var(--theme-accent)]';

export function ManualSessionModal({ token, spreadsheetId, onClose, onSaved }) {
  const [draft, setDraft] = useState({
    titre: '', date: todayForInput(), heure: '', duree: '', langue: 'FRA', salle: '', siege: '',
    note: '', coupDeCoeur: false, genre: '', depense: '', capucine: false, commentaire: '', affiche: '', tmdbId: '',
  });
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saved, setSaved] = useState(false);
  const titleRef = useRef(null);

  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    titleRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !saving) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose, saving]);

  const handleSearch = async () => {
    const title = draft.titre.trim();
    if (!title || searching) return;
    setSearching(true);
    setError('');
    setNotice('');
    try {
      const year = draft.date ? draft.date.slice(0, 4) : undefined;
      const movie = await searchMovieByTitle(title, year);
      if (!movie) {
        update('affiche', '');
        update('tmdbId', '');
        setNotice('Aucun film trouvé. Tu peux compléter la séance sans fiche TMDB.');
        return;
      }
      setDraft((current) => ({
        ...current,
        affiche: movie.affiche || '',
        tmdbId: movie.tmdbId || '',
        genre: movie.genre || current.genre,
        duree: movie.duree || current.duree,
      }));
      setNotice(movie.affiche ? 'Film associé à TMDB · affiche ajoutée.' : 'Film associé à TMDB · aucune affiche disponible.');
    } catch (searchError) {
      console.error('Erreur de recherche TMDB :', searchError);
      setError('La recherche TMDB a échoué. Vérifie ta connexion puis réessaie.');
    } finally {
      setSearching(false);
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!draft.titre.trim() || !draft.date || !draft.heure) {
      setError('Renseigne au minimum le titre, le jour et l’heure de la séance.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const year = draft.date.slice(0, 4);
      const numeroSeance = await getProchainNumeroSeance(token, spreadsheetId, year);
      const result = await saveFilmToSheet(token, spreadsheetId, {
        titre: draft.titre.trim(),
        date: toSheetDate(draft.date),
        heure: draft.heure,
        duree: draft.duree.trim(),
        langue: draft.langue.trim().toUpperCase(),
        salle: draft.salle.trim(),
        siege: draft.siege.trim() || 'Libre',
        note: draft.note,
        coupDeCoeur: draft.coupDeCoeur ? 1 : 0,
        genre: draft.genre.trim(),
        depense: draft.depense.trim().replace(',', '.') || '0,00',
        capucine: draft.capucine ? 1 : 0,
        commentaire: draft.commentaire.trim(),
        affiche: draft.affiche,
        tmdbId: draft.tmdbId,
        numeroSeance,
      });
      if (!result.success) throw new Error(result.error || 'La séance n’a pas pu être enregistrée.');
      setSaved(true);
      window.setTimeout(() => onSaved?.(), 650);
    } catch (saveError) {
      console.error('Erreur d’ajout de séance :', saveError);
      setError(saveError.message || 'La séance n’a pas pu être enregistrée.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="manual-session-title" className="relative max-h-[94dvh] w-full max-w-xl overflow-y-auto rounded-t-[30px] border border-[var(--theme-border)] bg-[var(--theme-surface)] px-5 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-6 shadow-2xl sm:rounded-[30px] sm:px-8 sm:pt-8">
        <button type="button" onClick={onClose} aria-label="Fermer" className="absolute right-5 top-5 flex h-11 w-11 items-center justify-center rounded-full text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"><X size={18} /></button>
        <p className="font-outfit text-[9px] font-black uppercase tracking-[0.22em] text-[var(--theme-accent)]">Carnet de séances / ajout manuel</p>
        <h2 id="manual-session-title" className="mt-3 pr-12 font-galinoy text-[34px] italic leading-none text-[var(--theme-text)]">Une séance de plus.</h2>
        <p className="mt-2 font-outfit text-[12px] text-[var(--theme-text-secondary)]">Retrouve le film, puis complète les détails de ta sortie.</p>
        <div className="mt-5 h-px bg-[var(--theme-accent)]/30" />

        <form onSubmit={handleSave}>
          <div className="mt-5">
            <p className="mb-4 font-outfit text-[10px] font-black uppercase tracking-[0.2em] text-[var(--theme-accent)]">01 / Le film</p>
            <Field label="Titre">
              <div className="flex items-center gap-3 border-b border-[var(--theme-border)] focus-within:border-[var(--theme-accent)]">
                <Search size={17} className="shrink-0 text-[var(--theme-accent)]" />
                <input ref={titleRef} className={`${inputClass} border-0`} value={draft.titre} onChange={(event) => update('titre', event.target.value)} placeholder="Rechercher un titre" autoComplete="off" />
                <button type="button" onClick={handleSearch} disabled={searching || !draft.titre.trim()} className="min-h-11 shrink-0 font-outfit text-[9px] font-black uppercase tracking-widest text-[var(--theme-accent)] disabled:opacity-40" aria-label="Rechercher le film sur TMDB">
                  {searching ? <LoaderCircle size={17} className="animate-spin" /> : 'TMDB ↗'}
                </button>
              </div>
            </Field>
            <div className="mt-4 flex min-h-[112px] items-center gap-4 border-b border-[var(--theme-border)]/70 pb-4">
              <div className="flex h-[112px] w-[76px] shrink-0 items-center justify-center overflow-hidden bg-[var(--theme-bg)] text-[var(--theme-text-secondary)]">
                {draft.affiche ? <img src={draft.affiche} alt={`Affiche de ${draft.titre}`} className="h-full w-full object-cover" /> : <ImagePlus size={22} className="opacity-40" />}
              </div>
              <div className="min-w-0">
                <p className="font-galinoy text-[21px] italic leading-tight text-[var(--theme-text)]">{draft.titre || 'Le film apparaîtra ici'}</p>
                <p className="mt-1 font-outfit text-[11px] text-[var(--theme-text-secondary)]">{draft.genre || 'Genre à préciser'}</p>
                {draft.tmdbId && <p className="mt-3 font-outfit text-[9px] font-black uppercase tracking-[0.16em] text-[var(--theme-accent)]">TMDB · {draft.tmdbId}</p>}
                {notice && <p role="status" className="mt-2 font-outfit text-[10px] text-[var(--theme-text-secondary)]">{notice}</p>}
              </div>
            </div>
          </div>

          <div className="mt-5">
            <p className="mb-4 font-outfit text-[10px] font-black uppercase tracking-[0.2em] text-[var(--theme-accent)]">02 / La séance</p>
            <div className="grid grid-cols-2 gap-x-6 gap-y-4">
              <Field label="Jour séance"><input className={inputClass} type="date" value={draft.date} onChange={(event) => update('date', event.target.value)} /></Field>
              <Field label="Heure séance"><input className={inputClass} type="time" value={draft.heure} onChange={(event) => update('heure', event.target.value)} /></Field>
              <Field label="Durée"><input className={inputClass} value={draft.duree} onChange={(event) => update('duree', event.target.value)} placeholder="2h46" /></Field>
              <Field label="Langue"><select className={`${inputClass} appearance-none`} value={draft.langue} onChange={(event) => update('langue', event.target.value)}><option value="FRA">FRA · VF</option><option value="ENG">ENG</option><option value="VOST">VOST</option><option value="GER">GER</option><option value="CHI">CHI</option><option value="ITA">ITA</option><option value="">Autre / non précisée</option></select></Field>
              <Field label="Salle"><input className={inputClass} value={draft.salle} onChange={(event) => update('salle', event.target.value)} placeholder="Cinéma · salle" /></Field>
              <Field label="Place"><input className={inputClass} value={draft.siege} onChange={(event) => update('siege', event.target.value)} placeholder="H 12 · libre par défaut" /></Field>
            </div>
          </div>

          <div className="mt-6">
            <p className="mb-4 font-outfit text-[10px] font-black uppercase tracking-[0.2em] text-[var(--theme-accent)]">03 / Ton regard</p>
            <div className="grid grid-cols-2 gap-x-6 gap-y-4">
              <Field label="Note · sur 5">
                <div className="flex h-10 items-center gap-0.5" role="group" aria-label="Choisir une note sur 5">
                  {[1, 2, 3, 4, 5].map((star) => <button key={star} type="button" onClick={() => update('note', Number(draft.note) === star ? star - 0.5 : star)} aria-label={`${star} sur 5`} className={`min-h-11 px-0.5 text-[24px] leading-none transition-colors ${Number(draft.note) >= star ? 'text-[var(--theme-accent)]' : Number(draft.note) >= star - 0.5 ? 'text-[var(--theme-accent)]/60' : 'text-[var(--theme-border)]'}`}>★</button>)}
                  <span className="ml-2 font-outfit text-[11px] text-[var(--theme-text-secondary)]">{draft.note || '—'} / 5</span>
                </div>
              </Field>
              <Field label="Genre"><input className={inputClass} value={draft.genre} onChange={(event) => update('genre', event.target.value)} placeholder="Ex. Drame" /></Field>
              <Field label="Extras · dépense"><div className="flex items-center gap-2"><input className={inputClass} inputMode="decimal" value={draft.depense} onChange={(event) => update('depense', event.target.value)} placeholder="0,00" /><span className="font-outfit text-[12px] text-[var(--theme-text-secondary)]">€</span></div></Field>
              <div className="flex flex-col justify-end gap-2 pb-1">
                <button type="button" aria-pressed={draft.coupDeCoeur} onClick={() => update('coupDeCoeur', !draft.coupDeCoeur)} className={`flex min-h-10 items-center gap-2 font-outfit text-[11px] transition-colors ${draft.coupDeCoeur ? 'text-rose-400' : 'text-[var(--theme-text-secondary)]'}`}><Heart size={16} fill={draft.coupDeCoeur ? 'currentColor' : 'none'} /> Coup de cœur</button>
                <button type="button" aria-pressed={draft.capucine} onClick={() => update('capucine', !draft.capucine)} className={`flex min-h-10 items-center gap-2 font-outfit text-[11px] transition-colors ${draft.capucine ? 'text-[var(--theme-accent)]' : 'text-[var(--theme-text-secondary)]'}`}><span className={`grid h-4 w-4 place-items-center rounded-full border ${draft.capucine ? 'border-[var(--theme-accent)] bg-[var(--theme-accent)] text-[var(--theme-bg)]' : 'border-current'}`}>{draft.capucine && <Check size={10} />}</span> Capucines</button>
              </div>
              <Field label="Comment" className="col-span-2"><textarea className="min-h-[66px] w-full resize-y border-0 border-b border-[var(--theme-border)] bg-transparent px-0 py-2 font-galinoy text-[17px] italic text-[var(--theme-text)] outline-none placeholder:font-outfit placeholder:text-[12px] placeholder:not-italic placeholder:text-[var(--theme-text-secondary)] focus:border-[var(--theme-accent)]" value={draft.commentaire} onChange={(event) => update('commentaire', event.target.value)} placeholder="Ton avis à chaud…" /></Field>
              <Field label="Affiche · URL" className="col-span-2"><input className={`${inputClass} font-outfit text-[12px]`} value={draft.affiche} onChange={(event) => update('affiche', event.target.value)} placeholder="Renseignée automatiquement par TMDB" /></Field>
              <Field label="TMDB ID" className="col-span-2"><input className={`${inputClass} font-outfit text-[12px]`} inputMode="numeric" value={draft.tmdbId} onChange={(event) => update('tmdbId', event.target.value)} placeholder="Renseigné automatiquement par TMDB" /></Field>
            </div>
          </div>

          {error && <p role="alert" className="mt-5 font-outfit text-[12px] font-semibold text-red-400">{error}</p>}
          <button type="submit" disabled={saving || saved} className="mt-6 flex min-h-[58px] w-full items-center justify-center gap-2 rounded-full bg-[var(--theme-accent)] px-6 font-outfit text-[11px] font-black uppercase tracking-[0.18em] text-[var(--theme-accent-ink)] transition-transform active:scale-[0.98] disabled:opacity-70">
            {saved ? <><Check size={17} /> Séance ajoutée</> : saving ? <><LoaderCircle size={16} className="animate-spin" /> Enregistrement…</> : 'Ajouter à mon historique'}
          </button>
          <p className="mt-3 text-center font-outfit text-[10px] text-[var(--theme-text-secondary)]">Enregistrement dans ta base de séances</p>
        </form>
      </section>
    </div>
  );
}
