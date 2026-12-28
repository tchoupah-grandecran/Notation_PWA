import { useEffect, useState } from 'react';
import { Check, Film, LoaderCircle, RotateCcw, Search, X } from 'lucide-react';
import { SmartPoster } from './SmartPoster';
import { CapucinePill } from './CapucinePill';
import { ImaxTag } from './ImaxTag';
import { ChubbyHeart } from './ChubbyHeart';
import { UI_LAYERS } from '../uiLayers';
import { searchTmdbCandidates, updateTmdbMetadataInSheet } from '../api';

const isMarked = (value) =>
  value === true || value === 1 || ['1', 'oui', 'true'].includes(String(value ?? '').trim().toLowerCase());

const getYear = (value) => String(value || '').match(/\b(?:19|20)\d{2}\b/)?.[0] || '';

const formatDate = (value) => {
  const [day, month, year] = String(value || '').split('/').map(Number);
  if (!day || !month || !year) return value || '';
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    .format(new Date(year, month - 1, day));
};

// Recto et verso partagent exactement ces classes : même taille, même découpe.
const FACE = 'film-face film-ticket-cut absolute inset-0 flex flex-col overflow-hidden cursor-pointer';
const FIELD = 'h-10 min-w-0 rounded-lg border border-[#8a6f64] bg-white px-3 text-xs text-[#2a1a1f]';

export function FilmDetailModal({ film, onClose, ratingScale = 5, token, spreadsheetId, onFilmUpdated }) {
  const [showDetails, setShowDetails] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [year, setYear] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [searching, setSearching] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!film) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [film]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
      if (event.target.tagName === 'INPUT') return;
      if (event.key === 'ArrowLeft') setShowDetails(false);
      if (event.key === 'ArrowRight') setShowDetails(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (!film) return null;

  const title = film.titre || 'Film sans titre';
  const favorite = isMarked(film.coupDeCoeur);
  const note = film.note ? String(film.note).replace('.', ',') : '';
  const comment = String(film.commentaire || '').trim();
  const titleSize = title.length > 40 ? 'text-[26px]' : 'text-[34px]';

  const rows = [
    ['Heure', film.heure],
    ['Salle', film.salle],
    ['Siège', film.siege],
    ['Dépense', film.depense ? String(film.depense).replace('.', ',') : ''],
    ['Durée', film.duree],
    ['Langue', film.langue],
    ['Genre', film.genre],
  ].filter(([, value]) => value);

  const closeEditor = () => {
    setEditorOpen(false);
    setCandidates([]);
    setError('');
  };

  const openEditor = () => {
    setQuery(film.titre || '');
    setYear(getYear(film.date));
    setError('');
    setEditorOpen(true);
  };

  const search = async (event) => {
    event.preventDefault();
    setSearching(true);
    setError('');
    try {
      const results = await searchTmdbCandidates(query, year);
      setCandidates(results);
      if (!results.length) setError('Aucun résultat pour cette recherche.');
    } catch (err) {
      setError(err?.message || 'La recherche TMDB a échoué.');
    } finally {
      setSearching(false);
    }
  };

  const select = async (candidate) => {
    if (!candidate.affiche || !film.sheetRow || !token || !spreadsheetId) {
      setError('Cette fiche ne peut pas être mise à jour dans le tableur.');
      return;
    }
    setSavingId(candidate.tmdbId);
    setError('');
    try {
      const updated = { ...film, affiche: candidate.affiche.replace('/w342', '/w500'), tmdbId: candidate.tmdbId };
      await updateTmdbMetadataInSheet(token, spreadsheetId, film.sheetRow, updated);
      onFilmUpdated?.(updated);
      closeEditor();
    } catch (err) {
      setError(err?.message || 'Impossible d’enregistrer ce film dans le tableur.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 flex items-center justify-center px-4 py-5 font-outfit"
      style={{
        zIndex: UI_LAYERS.filmDetailModal,
        paddingTop: 'max(1.25rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))',
      }}
    >
      <div className="absolute inset-0 bg-black/40 backdrop-blur-lg" onClick={onClose} />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Souvenir de séance : ${title}`}
        className="relative h-full max-h-[800px] w-[min(88vw,400px)] drop-shadow-2xl"
      >
        <div className="h-full w-full [perspective:1600px]" onClick={() => setShowDetails((value) => !value)}>
          <div
            className="film-flip relative h-full w-full"
            style={{ transform: showDetails ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
          >
            {/* Recto : l'émotion de la séance */}
            <section aria-hidden={showDetails} inert={showDetails} className={`${FACE} bg-[#0d0a10] text-white`}>
              {favorite && film.affiche && (
                <img src={film.affiche} alt="" aria-hidden="true" className="pointer-events-none absolute -left-10 -top-10 h-[70%] w-[calc(100%+5rem)] max-w-none object-cover opacity-50 blur-3xl" />
              )}
              <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-4 pt-7 text-center scrollbar-hide">
                <div
                  className="film-ticket-cut mx-auto aspect-[2/3]"
                  style={{ width: 'clamp(160px, calc((100dvh - 340px) * 0.66), 270px)' }}
                >
                  <SmartPoster afficheInitiale={film.affiche} titre={title} className="h-full w-full" />
                </div>
                {favorite && (
                  <p className="mt-5 flex items-center justify-center gap-1.5 text-[13px] font-semibold text-[#ff9d8f]">
                    <ChubbyHeart className="h-3.5 w-3.5" />
                    Coup de cœur
                  </p>
                )}
                <h2 className={`mt-2 break-words font-galinoy italic leading-[1.05] ${titleSize}`}>{title}</h2>
                <p className="mt-2 flex items-baseline justify-center gap-3 text-[13px] text-white/75">
                  {note && <span className="font-galinoy text-[26px] italic text-white">{note}<span className="text-[13px] opacity-60">/{ratingScale}</span></span>}
                  {formatDate(film.date)}
                </p>
                {comment && (
                  <p className={`mt-4 whitespace-pre-line break-words text-[16px] leading-snug ${favorite ? 'text-[#ffe27a]' : 'text-white'}`}>
                    « {comment} »
                  </p>
                )}
              </div>
              <button type="button" aria-label={`Voir les détails de ${title}`} className="relative flex shrink-0 items-center justify-center gap-1.5 pb-7 pt-3 text-[12px] text-white/70">
                <RotateCcw size={12} aria-hidden="true" />
                Retourner le billet
              </button>
            </section>

            {/* Verso : le billet, à la même découpe que le recto */}
            <section aria-hidden={!showDetails} inert={!showDetails} className={`${FACE} bg-[#f4e9d8] text-[#2a1a1f]`} style={{ transform: 'rotateY(180deg)' }}>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-4 pt-16 scrollbar-hide">
                <div className="flex justify-between gap-3 border-b-[3px] border-dashed border-[#8a6f64] pb-3 text-[13px] font-semibold">
                  <span>{film.numero ? `Séance n° ${film.numero}` : 'Séance'}</span>
                  <span className="tabular-nums">{film.date}</span>
                </div>

                <dl>
                  {rows.map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-4 border-b border-[#2a1a1f]/10 py-3 text-[13px]">
                      <dt className="text-[#6d5960]">{label}</dt>
                      <dd className="min-w-0 break-words text-right font-semibold">{value}</dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {isMarked(film.capucine) && <CapucinePill />}
                  <ImaxTag salle={film.salle} />
                </div>

                {film.sheetRow && (
                  <div className="mt-4 cursor-default" onClick={(event) => event.stopPropagation()}>
                    {!editorOpen ? (
                      <button type="button" onClick={openEditor} className="min-h-11 w-full text-[12px] underline">
                        Corriger le film ou l’affiche
                      </button>
                    ) : (
                      <div className="space-y-2">
                        <form onSubmit={search} className="space-y-2">
                          <input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Titre à rechercher" placeholder="Titre du film" className={`${FIELD} w-full`} />
                          <div className="flex gap-2">
                            <input value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))} aria-label="Année de sortie" placeholder="Année (facultative)" inputMode="numeric" className={`${FIELD} flex-1`} />
                            <button type="submit" disabled={searching || !query.trim()} className="flex h-10 items-center gap-2 rounded-lg bg-[#2a1a1f] px-3 text-xs font-semibold text-[#f4e9d8] disabled:opacity-50">
                              {searching ? <LoaderCircle size={14} className="animate-spin" /> : <Search size={14} />}
                              Rechercher
                            </button>
                          </div>
                        </form>

                        {error && <p role="status" className="text-xs text-[#a3242f]">{error}</p>}

                        {candidates.map((candidate) => (
                          <button
                            key={candidate.tmdbId}
                            type="button"
                            disabled={!candidate.affiche || savingId !== null}
                            onClick={() => select(candidate)}
                            className="flex w-full items-center gap-3 rounded-lg border border-[#8a6f64]/40 p-2 text-left disabled:opacity-45"
                          >
                            {candidate.affiche
                              ? <img src={candidate.affiche} alt="" className="h-14 w-10 rounded object-cover" />
                              : <Film size={18} className="mx-3" />}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-semibold">{candidate.titre}</span>
                              <span className="block truncate text-[11px] text-[#6d5960]">{candidate.dateSortie?.slice(0, 4) || 'Année inconnue'}</span>
                            </span>
                            {savingId === candidate.tmdbId ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />}
                          </button>
                        ))}

                        <button type="button" onClick={closeEditor} className="w-full py-2 text-xs text-[#6d5960]">Annuler</button>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className="shrink-0 px-6 pb-7 pt-3 text-center">
                <h2 className="truncate font-galinoy text-[22px] italic">{title}</h2>
                <button type="button" aria-label="Voir l’affiche" className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-[#6d5960]">
                  <RotateCcw size={12} aria-hidden="true" />
                  Revoir l’affiche
                </button>
              </div>
            </section>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer la fiche du film"
          className={`absolute right-3 top-3 z-20 flex h-11 w-11 items-center justify-center rounded-full shadow-lg ${showDetails ? 'bg-[#2a1a1f] text-[#f4e9d8]' : 'bg-[#f7f3e9] text-[#27232b]'}`}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}