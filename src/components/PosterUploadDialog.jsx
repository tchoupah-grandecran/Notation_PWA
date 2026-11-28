import { useRef, useState } from 'react';
import { Camera, ImagePlus, LoaderCircle, X } from 'lucide-react';
import { uploadPosterFile } from '../posterUpload';
import { updatePosterInSheet } from '../api';

export function PosterUploadDialog({ film, token, spreadsheetId, onClose, onSaved }) {
  const libraryInput = useRef(null);
  const cameraInput = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || busy) return;
    setBusy(true);
    setError('');
    try {
      const url = await uploadPosterFile(file);
      await updatePosterInSheet(token, spreadsheetId, film.sheetRow, url);
      onSaved?.(film, url);
      onClose();
    } catch (uploadError) {
      setError(uploadError?.message || 'Impossible d’ajouter cette affiche. Réessaie.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[180] flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="poster-upload-title" className="relative w-full max-w-sm rounded-[28px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 text-[var(--theme-text)] shadow-2xl">
        <button type="button" onClick={onClose} disabled={busy} aria-label="Fermer" className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full opacity-65 hover:bg-white/5 disabled:opacity-30"><X size={18}/></button>
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--theme-accent)]/10 text-[var(--theme-accent)]"><ImagePlus size={22}/></div>
        <h2 id="poster-upload-title" className="pr-10 font-galinoy text-2xl italic">Ajouter une affiche</h2>
        <p className="mt-1 font-outfit text-sm opacity-60">{film.titre || 'Ce film'} · l’image sera ajoutée à ton journal.</p>
        <input ref={libraryInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleFile}/>
        <input ref={cameraInput} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" onChange={handleFile}/>
        <div className="mt-6 grid gap-3">
          <button type="button" onClick={() => libraryInput.current?.click()} disabled={busy} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--theme-accent)] px-4 font-outfit text-sm font-semibold text-black disabled:opacity-50">
            {busy ? <LoaderCircle size={17} className="animate-spin"/> : <ImagePlus size={17}/>} {busy ? 'Téléversement…' : 'Choisir dans la bibliothèque'}
          </button>
          <button type="button" onClick={() => cameraInput.current?.click()} disabled={busy} className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-[var(--theme-border)] px-4 font-outfit text-sm font-semibold disabled:opacity-50"><Camera size={17}/> Prendre une photo</button>
        </div>
        {error && <p role="alert" className="mt-4 font-outfit text-xs text-red-400">{error}</p>}
      </section>
    </div>
  );
}
