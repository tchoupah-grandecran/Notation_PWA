import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Download, Share2, X } from 'lucide-react';
import { renderSlides } from './rankingCanvas';

export default function RankingPreview({ plan, list, year, cta, onClose }) {
  const [data, setData] = useState(null), [error, setError] = useState(''), [index, setIndex] = useState(0), [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false, urls = [];
    setIndex(0);
    setData(null);
    setError('');
    renderSlides(plan.slides, { list, year, cta, count: plan.count ?? plan.stats?.totalFilms ?? 0, stats: plan.stats }).then((files) => {
      if (cancelled) return;
      urls = files.map(file => URL.createObjectURL(file)); setData({ files, urls });
    }).catch(err => { console.error(err); if (!cancelled) setError('Impossible de préparer les images. Ferme puis réessaie.'); });
    return () => { cancelled = true; urls.forEach(url => URL.revokeObjectURL(url)); };
  }, [plan, list, year, cta]);

  const canShare = Boolean(data && navigator.canShare?.({ files: data.files }));

  async function exportFiles() {
    if (!data || busy) return;
    setBusy(true); setError('');
    try {
      if (canShare) await navigator.share({ files: data.files });
      else for (let i = 0; i < data.files.length; i++) {
        const link = document.createElement('a'); link.href = data.urls[i]; link.download = data.files[i].name; document.body.append(link); link.click(); link.remove();
        await new Promise(resolve => setTimeout(resolve, 300));
      }
    } catch (err) { if (err.name !== 'AbortError') setError('Le partage ou le téléchargement a échoué.'); }
    finally { setBusy(false); }
  }

  return <div className="td-modal td-preview" role="dialog" aria-modal="true" aria-label="Aperçu du carrousel">
    <header className="td-modal-head"><div><h2>APERÇU</h2><p>{data ? `${index + 1} / ${data.urls.length} · ${list.toUpperCase()} ${year}` : 'Préparation des images…'}</p></div><button type="button" className="td-icon" aria-label="Fermer" onClick={onClose}><X size={20}/></button></header>
    <div className="td-preview-stage" onTouchStart={e => { e.currentTarget.dataset.startX = String(e.touches[0].clientX); }} onTouchEnd={e => { const delta = e.changedTouches[0].clientX - Number(e.currentTarget.dataset.startX || 0); if (Math.abs(delta) > 45) setIndex(i => Math.max(0, Math.min((data?.urls.length || 1) - 1, i + (delta < 0 ? 1 : -1)))); }}>
      {data ? <img src={data.urls[index]} alt={`Slide ${index + 1} sur ${data.urls.length}`} /> : <p role="status">Génération du carrousel…</p>}
    </div>
    <div className="td-preview-nav"><button type="button" aria-label="Slide précédente" disabled={!data || index === 0} onClick={() => setIndex(i => i - 1)}><ArrowLeft size={21}/></button><div className="td-dots">{data?.urls.map((url, i) => <button type="button" key={url} aria-label={`Voir la slide ${i + 1}`} aria-current={i === index ? 'true' : undefined} className={i === index ? 'selected' : ''} onClick={() => setIndex(i)} />)}</div><button type="button" aria-label="Slide suivante" disabled={!data || index === data.urls.length - 1} onClick={() => setIndex(i => i + 1)}><ArrowRight size={21}/></button></div>
    {error && <p className="td-error" role="alert">{error}</p>}
    <div className="td-preview-actions"><button type="button" className="td-outline" onClick={onClose}>Modifier</button><button type="button" className="td-primary" disabled={!data || busy} onClick={exportFiles}>{canShare ? <Share2 size={18}/> : <Download size={18}/>} {busy ? 'Export…' : canShare ? 'Partager' : 'Exporter'}</button></div>
  </div>;
}