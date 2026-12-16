import { useEffect, useState } from 'react';
import { Download, Share2, X } from 'lucide-react';
import { renderSlides } from './rankingCanvas';

export default function RankingPreview({ plan, list, year, cta, onClose }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    let urls = [];
    renderSlides(plan.slides, { list, year, cta, count: plan.count })
      .then((files) => {
        if (cancelled) return;
        urls = files.map((file) => URL.createObjectURL(file));
        setResult({ files, urls });
      })
      .catch((err) => { console.error(err); if (!cancelled) setError('Impossible de préparer les images. Ferme et réessaie.'); });
    return () => { cancelled = true; urls.forEach((url) => URL.revokeObjectURL(url)); };
    // Rendu unique à l'ouverture de l'aperçu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const canShare = result && navigator.canShare?.({ files: result.files });

  const exportFiles = async () => {
    try {
      if (canShare) return await navigator.share({ files: result.files });
      for (const [i, url] of result.urls.entries()) {
        const link = document.createElement('a');
        link.href = url;
        link.download = result.files[i].name;
        link.click();
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
    } catch (err) {
      if (err.name !== 'AbortError') setError('Le partage a échoué. Réessaie.');
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Aperçu du carrousel" className="fixed inset-0 z-[200] flex flex-col bg-[#0C0C0E] font-outfit text-white">
      <div className="flex items-center justify-between px-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
        <p className="text-sm text-white/60">{result ? `${result.urls.length} slides, fais défiler` : 'Préparation des images…'}</p>
        <button type="button" onClick={onClose} aria-label="Fermer" className="grid h-11 w-11 place-items-center rounded-full bg-white/5"><X size={18} /></button>
      </div>
      <div className="flex min-h-0 flex-1 snap-x snap-mandatory items-center gap-4 overflow-x-auto px-6 py-4">
        {result?.urls.map((url, i) => <img key={url} src={url} alt={`Slide ${i + 1}`} className="max-h-full max-w-[85vw] snap-center rounded-xl border border-white/10" />)}
      </div>
      <div className="px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        {error && <p role="alert" className="mb-2 text-sm text-red-400">{error}</p>}
        <button type="button" disabled={!result} onClick={exportFiles} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-4 text-sm font-bold text-black disabled:opacity-40">
          {canShare ? <Share2 size={16} /> : <Download size={16} />}
          {canShare ? 'Partager' : 'Télécharger'}
        </button>
      </div>
    </div>
  );
}