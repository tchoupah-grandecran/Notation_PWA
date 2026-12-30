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

const formatTicketDate = (value) => {
  if (!value) return '';
  const raw = String(value).trim();
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) return raw;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  if (!match) return raw;
  return `${match[3]}/${match[2]}/${match[1]}`;
};

const formatDate = (value) => {
  if (!value) return '';
  const raw = String(value).trim();

  let day;
  let month;
  let year;

  if (raw.includes('/')) {
    [day, month, year] = raw.split('/').map(Number);
  } else {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
    if (match) {
      year = Number(match[1]);
      month = Number(match[2]);
      day = Number(match[3]);
    }
  }

  if (!day || !month || !year) return raw;
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return raw;

  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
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

  const flip = () => setShowDetails((value) => !value);
  const closeOnEmpty = (event) => { if (event.target === event.currentTarget) onClose?.(); };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Souvenir de séance : ${title}`}
      className="fixed inset-0 font-outfit text-white"
      style={{ zIndex: UI_LAYERS.filmDetailModal }}
    >
      {/* Fond assombri, avec l'ambiance de l'affiche pour les coups de cœur */}
      <div className="absolute inset-0 overflow-hidden bg-[#0d0a10]/80 backdrop-blur-xl">
        {favorite && film.affiche && (
          <img src={film.affiche} alt="" aria-hidden="true" className="absolute -left-10 -top-10 h-[65%] w-[calc(100%+5rem)] max-w-none object-cover opacity-25 blur-3xl" />
        )}
      </div>

      <div className="relative h-full overflow-y-auto overscroll-contain scrollbar-hide" onClick={closeOnEmpty}>
        <div
          className="mx-auto flex min-h-full max-w-[400px] flex-col items-center px-6 text-center"
          style={{
            paddingTop: 'calc(env(safe-area-inset-top, 0px) + 4.25rem)',
            paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1.25rem)',
          }}
          onClick={closeOnEmpty}
        >
          {/* Seule l'affiche se retourne : recto et verso partagent ce cadre */}
          <div className="shrink-0 drop-shadow-2xl">
            <div
              className="aspect-[2/3] [perspective:1400px]"
              style={{ width: 'clamp(250px, calc((100dvh - 360px) * 0.66), 300px)' }}
              onClick={flip}
            >
              <div className="film-flip relative h-full w-full" style={{ transform: showDetails ? 'rotateY(180deg)' : 'rotateY(0deg)' }}>
                <div aria-hidden={showDetails} className={FACE}>
                  <SmartPoster afficheInitiale={film.affiche} titre={title} className="h-full w-full" />
                </div>

                <section aria-hidden={!showDetails} inert={!showDetails} className={`${FACE} bg-[#f4e9d8] text-left text-[#2a1a1f]`} style={{ transform: 'rotateY(180deg)' }}>
                  <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 pt-4 scrollbar-hide">
                    <div className="flex justify-between gap-3 border-b-[3px] border-dashed border-[#8a6f64] pb-3 text-[13px] font-semibold">
                      <span>{film.numero ? `Séance n° ${film.numero}` : 'Séance'}</span>
                      <span className="tabular-nums">{formatTicketDate(film.date)}</span>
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
                </section>
              </div>
            </div>
          </div>

          {/* Zone fixe : le souvenir reste visible */}
          {favorite && (
            <p className="mt-6 flex items-center justify-center gap-1.5 text-[13px] font-semibold text-[#ff9d8f]">
              <ChubbyHeart className="h-3.5 w-3.5" />
              Coup de cœur
            </p>
          )}
          <h2 className={`break-words font-galinoy italic leading-[1.05] ${favorite ? 'mt-2' : 'mt-6'} ${titleSize}`}>{title}</h2>
          <p className="mt-2 flex items-baseline justify-center gap-3 text-[13px] text-white/75">
            {note && <span className="font-galinoy text-[26px] italic text-white">{note}<span className="text-[13px] opacity-60">/{ratingScale}</span></span>}
            {formatDate(film.date)}
          </p>
          {comment && (
            <p className={`mt-4 whitespace-pre-line break-words text-[16px] leading-snug ${favorite ? 'text-[#ffe27a]' : 'text-white'}`}>
              « {comment} »
            </p>
          )}

          <button type="button" onClick={flip} className="mt-auto flex min-h-11 shrink-0 items-center gap-1.5 pt-5 text-[13px] text-white/75">
            <RotateCcw size={13} aria-hidden="true" />
            {showDetails ? 'Revoir l’affiche' : 'Voir les détails'}
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label="Fermer la fiche du film"
        className="absolute right-4 flex h-11 w-11 items-center justify-center rounded-full bg-[#f7f3e9] text-[#27232b] shadow-lg"
        style={{ top: 'calc(env(safe-area-inset-top, 0px) + 0.75rem)' }}
      >
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
}