import { useEffect, useRef, useState } from 'react';
import { Search, X, Heart, LoaderCircle, ImagePlus, Check } from 'lucide-react';
import { getProchainNumeroSeance, saveFilmToSheet, searchMovieByTitle } from '../api';
import { UI_LAYERS } from '../uiLayers';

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

const inputClass = 'min-h-10 w-full border-0 border-b border-[var(--theme-border)] bg-transparent px-0 py-1 font-outfit text-[14px] text-[var(--theme-text)] outline-none transition-colors placeholder:text-[13px] placeholder:font-normal placeholder:text-[var(--theme-text-secondary)] focus:border-[var(--theme-accent)]';

const Star = ({ fill, size = 30 }) => {
  const filledWidth = `${Math.max(0, Math.min(1, fill)) * 100}%`;
  const path = 'M12 2l2.9 6 6.6 1-4.8 4.7 1.1 6.6L12 17.2l-5.8 3.1 1.1-6.6L2.5 9l6.6-1z';
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0"><path d={path} fill="var(--theme-border)" /><path d={path} fill="var(--theme-accent)" style={{ clipPath: `inset(0 ${100 - (parseFloat(filledWidth) || 0)}% 0 0)` }} /></svg>;
};

export function ManualSessionModal({ token, spreadsheetId, ratingScale = 5, onClose, onSaved }) {
  const [draft, setDraft] = useState({
    titre: '', date: todayForInput(), heure: '', duree: '', langue: 'FRA', salle: '', siege: '',
    note: 0, coupDeCoeur: false, genre: '', depense: '', capucine: false, commentaire: '', affiche: '', tmdbId: '',
  });
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saved, setSaved] = useState(false);
  const [isDraggingRating, setIsDraggingRating] = useState(false);
  const titleRef = useRef(null);
  const starsRef = useRef(null);
  const safeRatingScale = Number(ratingScale) === 10 ? 10 : 5;
  const closeRef = useRef(onClose);
  const savingRef = useRef(saving);
  closeRef.current = onClose;
  savingRef.current = saving;

  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }));

  const setRatingFromPointer = (event) => {
    if (!starsRef.current) return;
    const { left, width } = starsRef.current.getBoundingClientRect();
    if (width <= 0) return;
    const position = Math.max(0, Math.min(width, event.clientX - left));
    update('note', Math.round((position / width) * safeRatingScale * 2) / 2);
  };

  const handleRatingKeyDown = (event) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      update('note', Math.min(safeRatingScale, Number(draft.note) + 0.5));
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      update('note', Math.max(0, Number(draft.note) - 0.5));
    } else if (event.key === 'Home') {
      event.preventDefault();
      update('note', 0);
    } else if (event.key === 'End') {
      event.preventDefault();
      update('note', safeRatingScale);
    }
  };

  useEffect(() => {
    titleRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !savingRef.current) closeRef.current();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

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
    if (!Number.isFinite(Number(draft.note)) || Number(draft.note) <= 0 || Number(draft.note) > safeRatingScale) {
      setError('Choisis une note avant d’enregistrer la séance.');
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
        langue: (draft.langue === 'AUTRE' ? draft.customLang : draft.langue).trim().toUpperCase(),
        salle: draft.salle.trim() ? (draft.salle.trim().toLowerCase().startsWith('salle') ? draft.salle.trim() : `Salle ${draft.salle.trim()}`) : '',
        siege: draft.siege.trim() || 'Libre',
        note: draft.note,
        coupDeCoeur: draft.coupDeCoeur ? 1 : 0,
        genre: draft.genre.trim(),
        depense: draft.depense.trim() || '0,00',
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
    <div className="fixed inset-0 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-6" style={{ zIndex: UI_LAYERS.manualSessionModal }} onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="manual-session-title" className="relative max-h-[94dvh] w-full max-w-xl overflow-y-auto rounded-t-[30px] border border-[var(--theme-border)] bg-[var(--theme-surface)] px-5 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-6 shadow-2xl sm:rounded-[30px] sm:px-8 sm:pt-8">
        <button type="button" onClick={onClose} aria-label="Fermer" className="absolute right-5 top-5 flex h-11 w-11 items-center justify-center rounded-full text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"><X size={18} /></button>
        <p className="font-outfit text-[9px] font-black uppercase tracking-[0.22em] text-[var(--theme-accent)]">Carnet de séances / ajout manuel</p>
        <h2 id="manual-session-title" className="mt-3 pr-12 font-outfit text-[24px] font-semibold leading-tight text-[var(--theme-text)]">Ajouter une séance</h2>
        <p className="mt-2 font-outfit text-[12px] text-[var(--theme-text-secondary)]">Retrouve le film, puis complète les détails de ta sortie.</p>
        <div className="mt-5 h-px bg-[var(--theme-accent)]/30" />

        <form onSubmit={handleSave}>
          <div className="mt-5">
            <p className="mb-4 font-outfit text-[10px] font-black uppercase tracking-[0.2em] text-[var(--theme-accent)]">01 / Le film</p>
            <div className="flex min-h-12 items-center gap-2 rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg)] py-1 pl-4 pr-1 transition-colors focus-within:border-[var(--theme-accent)]">
              <input ref={titleRef} className="min-h-10 min-w-0 flex-1 bg-transparent font-outfit text-[14px] text-[var(--theme-text)] outline-none placeholder:text-[var(--theme-text-secondary)]" value={draft.titre} onChange={(event) => update('titre', event.target.value)} placeholder="Rechercher un film" autoComplete="off" aria-label="Rechercher un film" onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); handleSearch(); } }} />
              <button type="button" onClick={handleSearch} disabled={searching || !draft.titre.trim()} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--theme-accent)] transition-colors hover:bg-[var(--theme-accent-muted)] disabled:opacity-40" aria-label="Rechercher le film sur TMDB">
                {searching ? <LoaderCircle size={17} className="animate-spin" /> : <Search size={17} />}
              </button>
            </div>
            <div className="mt-4 flex min-h-[112px] items-center gap-4 border-b border-[var(--theme-border)]/70 pb-4">
              <div className="flex h-[112px] w-[76px] shrink-0 items-center justify-center overflow-hidden bg-[var(--theme-bg)] text-[var(--theme-text-secondary)]">
                {draft.affiche ? <img src={draft.affiche} alt={`Affiche de ${draft.titre}`} className="h-full w-full object-cover" /> : <ImagePlus size={22} className="opacity-40" />}
              </div>
              <div className="min-w-0">
                <p className="font-galinoy text-[21px] italic leading-tight text-[var(--theme-text)]">{draft.titre || 'Film'}</p>
                <p className="mt-1 font-outfit text-[11px] text-[var(--theme-text-secondary)]">{draft.genre || 'Genre'}</p>
                {draft.tmdbId && <p className="mt-2 font-outfit text-[9px] text-[var(--theme-text-secondary)] opacity-55">TMDB {draft.tmdbId}</p>}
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
              <Field label="Langue"><select className={`${inputClass} appearance-none`} value={['FRA', 'ENG', 'GER', 'CHI', 'ITA', 'JPN', 'ESP', ''].includes(draft.langue) ? draft.langue : 'AUTRE'} onChange={(event) => update('langue', event.target.value)}><option value="FRA">Français · FRA</option><option value="ENG">Anglais · ENG</option><option value="GER">Allemand · GER</option><option value="CHI">Chinois · CHI</option><option value="ITA">Italien · ITA</option><option value="JPN">Japonais · JPN</option><option value="ESP">Espagnol · ESP</option><option value="AUTRE">Autre langue</option><option value="">Non précisée</option></select></Field>
              {draft.langue === 'AUTRE' && <Field label="Trigramme de langue" className="col-span-2"><input className={`${inputClass} uppercase`} maxLength={3} value={draft.customLang || ''} onChange={(event) => setDraft((current) => ({ ...current, customLang: event.target.value.toUpperCase() }))} placeholder="Ex. KOR" /></Field>}
              <Field label="Salle"><input className={inputClass} value={draft.salle} onChange={(event) => update('salle', event.target.value)} placeholder="Salle" /></Field>
              <Field label="Place"><input className={inputClass} value={draft.siege} onChange={(event) => update('siege', event.target.value)} placeholder="H12 (Libre si vide)" /></Field>
            </div>
          </div>

          <div className="mt-6">
            <p className="mb-4 font-outfit text-[10px] font-black uppercase tracking-[0.2em] text-[var(--theme-accent)]">03 / Ton regard</p>
            <div className="grid grid-cols-2 gap-x-6 gap-y-4">
              <div className="col-span-2 flex flex-col items-center py-1">
                <div className="flex w-full items-center justify-center">
                  <div ref={starsRef} className="relative inline-flex items-center gap-[5px] touch-none" aria-label="Note du film">
                    {[...Array(safeRatingScale)].map((_, index) => <Star key={index} fill={Math.max(0, Math.min(1, Number(draft.note) - index))} size={safeRatingScale > 5 ? 24 : 32} />)}
                    <div role="slider" tabIndex={0} aria-label="Note du film" aria-valuemin={0} aria-valuemax={safeRatingScale} aria-valuenow={Number(draft.note)} aria-valuetext={draft.note ? `${draft.note} sur ${safeRatingScale}` : 'Aucune note'} onPointerDown={(event) => { setIsDraggingRating(true); setRatingFromPointer(event); event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={(event) => { if (isDraggingRating) setRatingFromPointer(event); }} onPointerUp={(event) => { setIsDraggingRating(false); if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }} onPointerCancel={() => setIsDraggingRating(false)} onKeyDown={handleRatingKeyDown} className="absolute inset-0 z-10 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]" />
                  </div>
                </div>
                <p className="mt-2 text-center font-outfit text-[11px] text-[var(--theme-text-secondary)]">Note choisie : <strong className="text-[var(--theme-text)]">{Number(draft.note).toLocaleString('fr-FR')} / {safeRatingScale}</strong></p>
              </div>
              <Field label="Genre"><input className={inputClass} value={draft.genre} onChange={(event) => update('genre', event.target.value)} placeholder="Ex. Drame" /></Field>
              <Field label="Extras · dépense"><div className="flex items-center gap-2"><input className={inputClass} inputMode="decimal" value={draft.depense} onChange={(event) => update('depense', event.target.value)} placeholder="0,00" /><span className="font-outfit text-[12px] text-[var(--theme-text-secondary)]">€</span></div></Field>
              <div className="col-span-2 flex gap-3">
                <button type="button" aria-pressed={draft.coupDeCoeur} onClick={() => update('coupDeCoeur', !draft.coupDeCoeur)} className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border font-outfit text-[11px] transition-colors ${draft.coupDeCoeur ? 'border-rose-500/50 bg-rose-500/10 text-rose-400' : 'border-[var(--theme-border)] text-[var(--theme-text-secondary)]'}`}><Heart size={17} fill={draft.coupDeCoeur ? 'currentColor' : 'none'} /> Coup de cœur</button>
                <button type="button" aria-pressed={draft.capucine} onClick={() => update('capucine', !draft.capucine)} className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border font-outfit text-[11px] transition-colors ${draft.capucine ? 'border-[var(--theme-accent)]/50 bg-[var(--theme-accent-muted)] text-[var(--theme-accent)]' : 'border-[var(--theme-border)] text-[var(--theme-text-secondary)]'}`}><img src="https://i.imgur.com/lg1bkrO.png" className={`h-[22px] w-[22px] rounded-full object-cover ${draft.capucine ? 'opacity-100' : 'opacity-45 grayscale'}`} alt="" /> Capucines</button>
              </div>
              <Field label="Comment" className="col-span-2"><textarea className="min-h-[66px] w-full resize-y border-0 border-b border-[var(--theme-border)] bg-transparent px-0 py-2 font-outfit text-[13px] text-[var(--theme-text)] outline-none placeholder:text-[var(--theme-text-secondary)] focus:border-[var(--theme-accent)]" value={draft.commentaire} onChange={(event) => update('commentaire', event.target.value)} placeholder="Ton avis à chaud…" /></Field>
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
