import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { GENRE_COLORS } from '../constants';
import { SmartPoster } from '../components/SmartPoster';
import { CapucinePill } from '../components/CapucinePill';
import { SlidersHorizontal, X, Ticket, LoaderCircle, Check, Search, ArrowDown, ArrowUp, Grid2X2, List } from 'lucide-react';
import { ImaxTag } from '../components/ImaxTag';
import { DataStateNotice } from '../components/DataStateNotice';
import { uploadPosterFile } from '../posterUpload';
import { searchMovieByTitle, updatePosterInSheet, updateTmdbMetadataInSheet } from '../api';
import { UI_LAYERS } from '../uiLayers';
import { FavoriteCard } from '../components/FavoriteCard';

/* ── Custom assets ─────────────────────────────────────────────────── */

const ChubbyHeart = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
  </svg>
);

const FavoriPill = () => (
  <div className="film-pill bg-[#E14A4A] font-outfit font-black uppercase text-white shadow-sm">
    <ChubbyHeart className="w-3 h-3 text-white" />
    <span className="text-[9px] font-black uppercase text-white">Coup de cœur</span>
  </div>
);

const normalizeSearchText = (value) => String(value ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLocaleLowerCase('fr-FR')
  .trim();

const isMarked = (value) => value === true || value === 1 || ['1', 'oui', 'true'].includes(normalizeSearchText(value));
const parseFilmNote = (value) => parseFloat(String(value ?? '').replace(',', '.'));
const getHighRatingThreshold = (ratingScale) => (Number(ratingScale) === 10 ? 8 : 4);
const getRatingFilterLabel = (ratingScale) => `≥ ${getHighRatingThreshold(ratingScale)}/${Number(ratingScale) === 10 ? 10 : 5}`;
const getHistoryYear = (value) => String(value || '').match(/\b(?:19|20)\d{2}\b/)?.[0] || '';
const parseHistoryDate = (value) => {
  if (!value) return 0;
  const [day, month, year] = String(value).split('/').map(Number);
  if (!day || !month || !year) return 0;
  return new Date(year, month - 1, day).getTime();
};

const PAGE_PADDING_TOP = 'calc(var(--header-page-offset, calc(var(--header-total-height, 96px) - 44px)) + 0.75rem)';

/* ── Cards ─────────────────────────────────────────────────────────── */

function RepeatCountPill({ count, className = '' }) {
  if (!count || count <= 1) return null;
  return (
    <span
      style={{ backgroundImage: 'var(--theme-accent-gradient)' }}
      className={`inline-flex items-center rounded-full px-2 py-0.5 font-outfit text-[11px] font-bold tabular-nums text-[var(--theme-accent-ink)] shadow-sm ring-2 ring-[var(--theme-bg)] ${className}`}
    >
      x{count}
    </span>
  );
}

function FeatureCard({ film, onClick, onAddPoster, isUploadingPoster, tmdbLookupStatus, repeatCount = 0, isHero = false }) {
  const noteDisplay = film.note ? String(film.note).replace(',', '.') : null;

  if (isHero) {
    const titleLength = String(film.titre || '').length;
    const titleSize = titleLength > 45 ? 'text-[14px]' : titleLength > 20 ? 'text-[16px]' : 'text-[22px]';

    return (
      <div className="px-5 pt-2 pb-8">
        <div
          onClick={onClick}
          onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onClick(); } }}
          role="button"
          tabIndex={0}
          aria-label={`${film.titre || 'Film'}${film.note ? `, note ${film.note}` : ''}${isMarked(film.coupDeCoeur) ? ', coup de cœur' : ''}${repeatCount > 1 ? `, vu ${repeatCount} fois` : ''}`}
          className="mx-auto flex max-w-[380px] cursor-pointer items-start transition-transform active:scale-[0.98]"
        >
          <div className="ticket-shadow relative w-[62%] shrink-0 -rotate-3">
            <div className="ticket-top relative overflow-hidden rounded-t-xl bg-[var(--theme-surface)]">
              <SmartPoster
                afficheInitiale={film.affiche}
                titre={film.titre}
                onMissingPosterClick={onAddPoster}
                isUploadingPoster={isUploadingPoster}
                disableTmdbFallback
                tmdbLookupStatus={tmdbLookupStatus}
                className="h-full w-full object-cover"
              />
            </div>
            <RepeatCountPill count={repeatCount} className="absolute -right-1 -top-1 z-20" />
          </div>

          <div className="ticket-shadow relative z-10 -ml-[11%] mt-14 w-[48%] rotate-3">
            <div className="ticket-stub flex aspect-[24/31] flex-col items-start gap-1.5 rounded-r-xl bg-[var(--theme-surface)] py-3 pl-5 pr-3">
              <h3 className={`line-clamp-3 w-full break-words font-galinoy italic leading-[1.12] ${titleSize}`}>{film.titre}</h3>
              {film.genre && <p className="font-outfit text-[11px] text-[var(--theme-text-secondary)]">{film.genre}</p>}
              <div className="flex flex-wrap gap-1">
                {isMarked(film.coupDeCoeur) && <FavoriPill />}
                {isMarked(film.capucine) && <CapucinePill compact />}
                <ImaxTag salle={film.salle} compact />
              </div>
              <div className="mt-auto">
                {noteDisplay && <p className="font-galinoy text-[34px] italic leading-none text-[var(--theme-accent)]">{noteDisplay.replace('.', ',')}</p>}
                <p className="mt-2 font-outfit text-[11px] tabular-nums text-[var(--theme-text-secondary)]">
                  {film.date}
                  {film.numero && <span className="block">N° {film.numero}</span>}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onClick(); } }}
      role="button"
      tabIndex={0}
      aria-label={`${film.titre || 'Film'}${film.note ? `, note ${film.note}` : ''}${repeatCount > 1 ? `, vu ${repeatCount} fois` : ''}`}
      className="relative mb-10 aspect-[2/3] w-full cursor-pointer transition-all duration-500 active:scale-[0.98] group"
    >
      <div className="relative h-full w-full overflow-hidden rounded-[1.75rem] shadow-2xl">
        <SmartPoster
          afficheInitiale={film.affiche}
          titre={film.titre}
          onMissingPosterClick={onAddPoster}
          isUploadingPoster={isUploadingPoster}
          disableTmdbFallback
          tmdbLookupStatus={tmdbLookupStatus}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-1000 group-hover:scale-110"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent to-60%" />
        <div className="absolute left-6 right-6 top-6 z-10 flex items-start justify-between">
          <div className="flex flex-col gap-2">
            {film.coupDeCoeur && <FavoriPill />}
          </div>
          <div className="flex items-center gap-2">
            {film.numero && (
              <span className="film-pill border border-white/10 bg-black/20 font-outfit font-black tracking-[0.12em] text-white/90 backdrop-blur-md">
                #{film.numero}
              </span>
            )}
            {isMarked(film.capucine) && <CapucinePill />}
          </div>
        </div>
        <div className="absolute bottom-0 left-0 right-0 p-8 pt-20">
          <div className="flex items-end justify-between gap-6">
            <div className="min-w-0 flex-1">
              <div className="mb-3 flex flex-wrap items-center gap-1.5">
                {film.genre && (
                  <span className={`film-pill border font-black uppercase tracking-widest ${GENRE_COLORS[film.genre] || 'border-white/20 text-white/60'}`}>
                    {film.genre}
                  </span>
                )}
                <ImaxTag salle={film.salle} />
              </div>
              <h3 className="font-galinoy text-2xl italic leading-[0.85] text-white">{film.titre}</h3>
              <span className="film-pill mt-3 border border-white/15 bg-black/20 font-outfit font-semibold tracking-wide text-white/70 backdrop-blur-md">{film.date}</span>
            </div>
            {noteDisplay && (
              <span className="film-pill h-7 border border-white/20 bg-black/25 px-2.5 font-galinoy text-[17px] italic text-white">{noteDisplay}</span>
            )}
          </div>
        </div>
      </div>
      <RepeatCountPill count={repeatCount} className="absolute -right-1 -top-1 z-20" />
    </div>
  );
}

function StandardRow({ film, onClick, onAddPoster, isUploadingPoster, tmdbLookupStatus, repeatCount = 0, showSeparator }) {
  const noteDisplay = film.note ? String(film.note).replace(',', '.') : null;
  const isFavorite = isMarked(film.coupDeCoeur);
  return (
    <div className="group">
      <div
        onClick={onClick}
        onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onClick(); } }}
        role="button"
        tabIndex={0}
        aria-label={`${film.titre || 'Film'}${film.note ? `, note ${film.note}` : ''}${isFavorite ? ', coup de cœur' : ''}${repeatCount > 1 ? `, vu ${repeatCount} fois` : ''}`}
        className={`grid grid-cols-[auto_1fr_auto] items-center gap-4 py-2 px-2 pr-4 cursor-pointer active:bg-white/5 rounded-xl transition-colors ${isFavorite ? 'bg-[var(--theme-surface)]' : ''}`}
      >
        <div className={`relative rounded-md bg-[var(--theme-surface)] aspect-[2/3] ${isFavorite ? 'h-[138px] w-[92px] border-[var(--theme-accent)]/50' : 'h-[117px] w-[78px] border-[var(--theme-border)]'}`}>
          <SmartPoster
            afficheInitiale={film.affiche}
            titre={film.titre}
            className="h-full w-full rounded-md object-cover"
            onMissingPosterClick={onAddPoster}
            isUploadingPoster={isUploadingPoster}
            disableTmdbFallback
            tmdbLookupStatus={tmdbLookupStatus}
          />
          <RepeatCountPill
            count={repeatCount}
            className={`absolute -right-1 -top-1 z-10 ${isFavorite ? 'ring-[var(--theme-surface)]' : ''}`}
          />
        </div>
        <div className="min-w-0">
          <div className="mb-1 flex items-center gap-2">
            <span className="text-[9px] font-black text-[var(--theme-text)] opacity-30 tracking-widest">#{film.numero}</span>
            {isMarked(film.capucine) && <CapucinePill compact />}
          </div>
          <p className="font-outfit text-[15px] font-semibold leading-snug text-[var(--theme-text)]">{film.titre}</p>
          <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-outfit text-[11px] text-[var(--theme-text-secondary)]">
            {film.genre && <span className="max-w-32 truncate font-medium" title={film.genre}>{film.genre}</span>}
            {film.date && <span className="tabular-nums">{film.date}</span>}
            {isFavorite && <span className="inline-flex items-center gap-1 font-semibold text-[var(--theme-accent)]"><ChubbyHeart className="h-3 w-3" /> Coup de cœur</span>}
            <ImaxTag salle={film.salle} compact />
          </div>
        </div>
        {noteDisplay && (
          <div className="film-pill border border-[var(--theme-border)] bg-[color-mix(in_srgb,var(--theme-accent)_12%,var(--theme-surface))] font-outfit text-[14px] font-semibold tabular-nums text-[var(--theme-accent)]">
            {noteDisplay}
          </div>
        )}
      </div>
      {showSeparator && <div className="h-px bg-[var(--theme-border)] mx-2 opacity-30" />}
    </div>
  );
}

function PosterGridCard({ film, onClick, repeatCount = 0 }) {
  const isFavorite = isMarked(film.coupDeCoeur);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${film.titre || 'Film'}${film.note ? `, note ${film.note}` : ''}${film.date ? `, séance du ${film.date}` : ''}${isFavorite ? ', coup de cœur' : ''}${repeatCount > 1 ? `, vu ${repeatCount} fois` : ''}`}
      className={`min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--theme-bg)] ${isFavorite ? 'col-span-2' : ''}`}
    >
      <span className="relative block aspect-[2/3] rounded-md bg-[var(--theme-surface)]">
        <SmartPoster
          afficheInitiale={film.affiche}
          titre={film.titre}
          className="h-full w-full rounded-md object-cover"
          disableTmdbFallback
        />
        {isFavorite && (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/75 px-2 py-1 font-outfit text-[11px] font-semibold text-white">
            <ChubbyHeart className="h-3.5 w-3.5 text-[#F07A64]" /> Coup de cœur
          </span>
        )}
        <RepeatCountPill count={repeatCount} className="absolute -right-1 -top-1 z-10" />
        {film.note && (
          <span className="absolute bottom-2 left-2 rounded-sm bg-black/70 px-1.5 py-1 font-outfit text-[11px] font-semibold tabular-nums text-white">
            {String(film.note).replace('.', ',')}
          </span>
        )}
      </span>
      <span className="mt-2 block truncate font-outfit text-[13px] font-semibold text-[var(--theme-text)]">{film.titre || 'Film sans titre'}</span>
      {film.genre && <span className="mt-0.5 block truncate font-outfit text-[11px] text-[var(--theme-text-secondary)]">{film.genre}</span>}
      {film.date && <span className="mt-0.5 block font-outfit text-[10px] tabular-nums text-[var(--theme-text-secondary)]">{film.date}</span>}
    </button>
  );
}

/* ── Filter Drawer ─────────────────────────────────────────────────── */

const FILTER_DEFS = [
  {
    id: 'coeur',
    label: 'Coup de cœur',
    icon: (active) => (
      <ChubbyHeart
        className={`w-3.5 h-3.5 transition-colors duration-200 ${
          active ? 'text-[#E14A4A]' : 'text-[var(--theme-text-secondary)]'
        }`}
      />
    ),
  },
  {
    id: 'capucine',
    label: 'Capucines',
    icon: (active) => (
      <img
        src="https://i.imgur.com/lg1bkrO.png"
        className={`w-3.5 h-3.5 object-contain transition-all duration-200 ${
          active ? 'opacity-100 grayscale-0' : 'opacity-60 grayscale'
        }`}
        alt=""
      />
    ),
  },
];

function FilterTypeCard({ def, active, count, onClick }) {
  return (
    <button
      onClick={onClick}
      type="button"
      aria-pressed={active}
      className={`flex min-h-14 min-w-0 items-center gap-3 rounded-2xl border p-3 text-left transition-all active:scale-[0.98] ${
        active
          ? 'border-[var(--theme-accent)]/60 bg-[color-mix(in_srgb,var(--theme-accent)_12%,transparent)]'
          : 'border-[var(--theme-border)] bg-[color-mix(in_srgb,var(--theme-text)_4%,transparent)] hover:bg-[color-mix(in_srgb,var(--theme-text)_7%,transparent)]'
      }`}
    >
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors ${
          active
            ? 'bg-[color-mix(in_srgb,var(--theme-accent)_16%,transparent)]'
            : 'bg-[color-mix(in_srgb,var(--theme-text)_6%,transparent)]'
        }`}
      >
        {def.icon(active)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-outfit text-[12px] font-semibold text-[var(--theme-text)]">
          {def.label}
        </span>
        <span className="mt-0.5 block font-outfit text-[10px] text-[var(--theme-text-secondary)]">
          {count} séance{count === 1 ? '' : 's'}
        </span>
      </span>
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors ${
          active
            ? 'bg-[var(--theme-accent)] text-[var(--theme-action-ink)]'
            : 'border border-[var(--theme-border)] text-transparent'
        }`}
      >
        <Check size={12} strokeWidth={3} />
      </span>
    </button>
  );
}

function YearToggle({ year, active, count, onClick }) {
  return (
    <button
      onClick={onClick}
      type="button"
      aria-pressed={active}
      className={`inline-flex min-h-10 w-full min-w-0 items-center justify-between gap-2 rounded-xl border px-3 transition-all active:scale-[0.98] ${
        active
          ? 'border-[var(--theme-accent)]/60 bg-[color-mix(in_srgb,var(--theme-accent)_14%,transparent)] text-[var(--theme-text)]'
          : 'border-[var(--theme-border)] bg-[color-mix(in_srgb,var(--theme-text)_4%,transparent)] text-[var(--theme-text-secondary)] hover:bg-[color-mix(in_srgb,var(--theme-text)_7%,transparent)]'
      }`}
    >
      <span className="font-outfit text-[12px] font-semibold">{year}</span>
      <span
        className={`font-outfit text-[10px] ${
          active ? 'text-[var(--theme-accent)] font-medium' : 'text-[var(--theme-text-secondary)]'
        }`}
      >
        {count}
      </span>
    </button>
  );
}

function FilterDrawer({
  isOpen,
  onClose,
  activeTypes,
  toggleType,
  activeYears,
  toggleYear,
  availableYears,
  availableGenres,
  activeGenres,
  toggleGenre,
  ratingScale,
  ratingRange,
  setRatingRange,
  sortDirection,
  setSortDirection,
  yearCounts,
  genreCounts,
  typeCounts,
  totalActive,
  resultCount,
  totalCount,
  onReset,
}) {
  const dragRef = useRef({ startY: 0, currentY: 0, dragging: false });
  const sheetRef = useRef(null);
  const [genreQuery, setGenreQuery] = useState('');
  const [showAllGenres, setShowAllGenres] = useState(false);
  const [activeThumb, setActiveThumb] = useState(null);

  const normalizedQuery = normalizeSearchText(genreQuery);
  const filteredGenres = availableGenres.filter((genre) =>
    normalizeSearchText(genre).includes(normalizedQuery)
  );
  const shouldCollapseGenres = !normalizedQuery && !showAllGenres && filteredGenres.length > 12;
  const visibleGenres = shouldCollapseGenres ? filteredGenres.slice(0, 12) : filteredGenres;
  const hiddenGenresCount = filteredGenres.length - visibleGenres.length;

  // Raccourcis de note dynamiques selon l'échelle (ex: /5 ou /10)
  const ratingPresets = [
    { label: 'Toutes', range: [0, ratingScale] },
    { label: `≥ ${ratingScale === 10 ? 6 : 3}`, range: [ratingScale === 10 ? 6 : 3, ratingScale] },
    { label: `≥ ${ratingScale === 10 ? 8 : 4}`, range: [ratingScale === 10 ? 8 : 4, ratingScale] },
    { label: `${ratingScale} uniquement`, range: [ratingScale, ratingScale] },
  ];

  // Les animations de sortie ne doivent jouer qu'après une première ouverture
  const hasOpenedRef = useRef(false);
  if (isOpen) hasOpenedRef.current = true;
  const hasOpened = hasOpenedRef.current;

  const handleTouchStart = (e) => {
    dragRef.current = { startY: e.touches[0].clientY, currentY: 0, dragging: true };
  };
  const handleTouchMove = (e) => {
    if (!dragRef.current.dragging) return;
    const dy = Math.max(0, e.touches[0].clientY - dragRef.current.startY);
    dragRef.current.currentY = dy;
    if (sheetRef.current) {
      sheetRef.current.style.transform = `translateY(${dy}px)`;
      sheetRef.current.style.transition = 'none';
    }
  };
  const handleTouchEnd = () => {
    if (!dragRef.current.dragging) return;
    dragRef.current.dragging = false;
    if (sheetRef.current) {
      sheetRef.current.style.transition = 'transform 300ms cubic-bezier(0.32,0.72,0,1)';
    }
    if (dragRef.current.currentY > 72) {
      onClose();
    } else if (sheetRef.current) {
      sheetRef.current.style.transform = 'translateY(0)';
    }
  };

  useEffect(() => {
    if (isOpen && sheetRef.current) {
      sheetRef.current.style.transform = 'translateY(0)';
      sheetRef.current.style.transition = '';
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setGenreQuery('');
      setShowAllGenres(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const isRatingFiltered = ratingRange[0] !== 0 || ratingRange[1] !== ratingScale;
  const visibleFilterDefs = FILTER_DEFS;

  return (
    <>
      <style>{`
        @keyframes fd-backdrop-in  { from { opacity: 0 } to { opacity: 1 } }
        @keyframes fd-backdrop-out { from { opacity: 1 } to { opacity: 0 } }
        @keyframes fd-sheet-in     { from { transform: translateY(100%) } to { transform: translateY(0) } }
        @keyframes fd-sheet-out    { from { transform: translateY(0) }    to { transform: translateY(100%) } }

        .fd-backdrop-enter { animation: fd-backdrop-in  220ms ease forwards; }
        .fd-backdrop-exit  { animation: fd-backdrop-out 240ms ease forwards; }
        .fd-sheet-enter    { animation: fd-sheet-in  320ms cubic-bezier(0.32,0.72,0,1) forwards; }
        .fd-sheet-exit     { animation: fd-sheet-out 260ms cubic-bezier(0.4,0,1,1) forwards; pointer-events: none; }
        @keyframes fd-dialog-in { from { opacity: 0; transform: translate(-50%, calc(-50% + 24px)); } to { opacity: 1; transform: translate(-50%, -50%); } }
        @keyframes fd-dialog-out { from { opacity: 1; transform: translate(-50%, -50%); } to { opacity: 0; transform: translate(-50%, calc(-50% + 18px)); } }
        @media (min-width: 640px) {
          .history-filter-panel { top: 50%; bottom: auto; left: 50%; right: auto; width: min(92vw, 720px); border-bottom: 1px solid var(--theme-border) !important; border-radius: 24px !important; }
          .history-filter-panel.fd-sheet-enter { animation: fd-dialog-in 260ms cubic-bezier(0.22,1,0.36,1) forwards; }
          .history-filter-panel.fd-sheet-exit { animation: fd-dialog-out 200ms ease forwards; }
        }
        .rating-range-input {
          appearance: none;
          -webkit-appearance: none;
          background: transparent;
          pointer-events: none;
          touch-action: pan-x;
        }
        .rating-range-input::-webkit-slider-runnable-track { height: 4px; background: transparent; }
        .rating-range-input::-moz-range-track { height: 4px; background: transparent; }
        .rating-range-input::-webkit-slider-thumb {
          appearance: none;
          -webkit-appearance: none;
          width: 22px;
          height: 22px;
          margin-top: -9px;
          border: 2px solid var(--theme-surface);
          border-radius: 50%;
          background: var(--theme-accent);
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.28), 0 0 0 1px color-mix(in srgb, var(--theme-accent) 65%, white);
          pointer-events: auto;
          cursor: grab;
        }
        .rating-range-input:active::-webkit-slider-thumb { cursor: grabbing; transform: scale(1.1); }
        .rating-range-input::-moz-range-thumb {
          width: 18px;
          height: 18px;
          border: 2px solid var(--theme-surface);
          border-radius: 50%;
          background: var(--theme-accent);
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.28), 0 0 0 1px color-mix(in srgb, var(--theme-accent) 65%, white);
          pointer-events: auto;
          cursor: grab;
        }
      `}</style>

      {/* Backdrop */}
      <div
        className={`app-modal-backdrop fixed inset-0 ${
          isOpen
            ? 'pointer-events-auto fd-backdrop-enter'
            : hasOpened
              ? 'pointer-events-none fd-backdrop-exit'
              : 'pointer-events-none opacity-0'
        }`}
        style={{ zIndex: UI_LAYERS.filterBackdrop }}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sheet */}
      <div
        ref={sheetRef}
        id="history-filter-drawer"
        role="dialog"
        aria-modal={isOpen ? 'true' : undefined}
        aria-labelledby="history-filter-title"
        aria-hidden={!isOpen}
        inert={!isOpen}
        className={`app-modal-panel history-filter-panel fixed bottom-0 left-0 right-0 rounded-t-[24px] border ${
          isOpen
            ? 'fd-sheet-enter'
            : hasOpened
              ? 'fd-sheet-exit'
              : 'translate-y-full'
        }`}
        style={{
          zIndex: UI_LAYERS.filterSheet,
          borderBottom: 'none',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          maxHeight: 'min(88dvh, 760px)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          willChange: 'transform',
          visibility: hasOpened ? 'visible' : 'hidden',
        }}
      >
        {/* Header entièrement glissable sur mobile */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="shrink-0 touch-none"
        >
          <div className="flex justify-center pt-3 pb-1">
            <div className="w-9 h-[3.5px] rounded-full bg-[var(--theme-text)] opacity-20" />
          </div>

          <div className="flex items-center justify-between px-5 pb-4 pt-1.5 sm:px-7">
            <div>
              <p className="font-outfit text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--theme-text-secondary)] opacity-70">
                Journal cinéma
              </p>
              <div className="mt-0.5 flex items-baseline gap-2.5">
                <h2
                  id="history-filter-title"
                  className="font-outfit text-[22px] font-semibold tracking-tight text-[var(--theme-text)]"
                >
                  Filtres
                </h2>
                <span className="font-outfit text-[11px] text-[var(--theme-text-secondary)]">
                  {totalActive
                    ? `${totalActive} filtre${totalActive > 1 ? 's' : ''} actif${totalActive > 1 ? 's' : ''}`
                    : 'Affinez votre journal'}
                </span>
              </div>
            </div>
            <button
              onClick={onClose}
              type="button"
              aria-label="Fermer les filtres"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--theme-border)] bg-[color-mix(in_srgb,var(--theme-text)_6%,transparent)] text-[var(--theme-text-secondary)] transition hover:bg-[color-mix(in_srgb,var(--theme-text)_10%,transparent)] active:scale-95"
            >
              <X size={16} strokeWidth={2} />
            </button>
          </div>
        </div>

        {/* Contenu scrollable */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 sm:px-7">
          {/* 1. Tri (Segmented control explicite) */}
          <section className="border-t border-[var(--theme-border)]/50 pt-5">
            <h3 className="mb-3 font-outfit text-[13px] font-semibold text-[var(--theme-text)]">
              Ordre des séances
            </h3>
            <div
              role="group"
              aria-label="Ordre des séances"
              className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--theme-border)] bg-[color-mix(in_srgb,var(--theme-text)_4%,transparent)] p-1"
            >
              <button
                type="button"
                aria-pressed={sortDirection === 'desc'}
                onClick={() => setSortDirection('desc')}
                className={`flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 font-outfit text-[12px] font-medium transition-all ${
                  sortDirection === 'desc'
                    ? 'bg-[var(--theme-surface)] text-[var(--theme-text)] shadow-sm ring-1 ring-[var(--theme-border)]'
                    : 'text-[var(--theme-text-secondary)] hover:text-[var(--theme-text)]'
                }`}
              >
                <ArrowDown size={13} strokeWidth={2.2} />
                Plus récentes
              </button>
              <button
                type="button"
                aria-pressed={sortDirection === 'asc'}
                onClick={() => setSortDirection('asc')}
                className={`flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 font-outfit text-[12px] font-medium transition-all ${
                  sortDirection === 'asc'
                    ? 'bg-[var(--theme-surface)] text-[var(--theme-text)] shadow-sm ring-1 ring-[var(--theme-border)]'
                    : 'text-[var(--theme-text-secondary)] hover:text-[var(--theme-text)]'
                }`}
              >
                <ArrowUp size={13} strokeWidth={2.2} />
                Plus anciennes
              </button>
            </div>
          </section>

          {/* 2. À la une (Critères booléens uniquement) */}
          <section className="mt-6 border-t border-[var(--theme-border)]/50 pt-5">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h3 className="font-outfit text-[13px] font-semibold text-[var(--theme-text)]">
                  À la une
                </h3>
                <p className="mt-0.5 font-outfit text-[10px] text-[var(--theme-text-secondary)]">
                  Sélectionnez un ou plusieurs critères
                </p>
              </div>
              {activeTypes.size > 0 && (
                <span className="font-outfit text-[10px] font-medium text-[var(--theme-accent)]">
                  {activeTypes.size} actif{activeTypes.size > 1 ? 's' : ''}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {visibleFilterDefs.map((def) => (
                <FilterTypeCard
                  key={def.id}
                  def={def}
                  active={activeTypes.has(def.id)}
                  count={typeCounts[def.id] || 0}
                  onClick={() => toggleType(def.id)}
                />
              ))}
            </div>
          </section>

          {/* 3. Note (Slider + raccourcis rapides synchronisés) */}
          <section className="mt-6 border-t border-[var(--theme-border)]/50 pt-5">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h3 className="font-outfit text-[13px] font-semibold text-[var(--theme-text)]">
                  Note
                </h3>
                <p className="mt-0.5 font-outfit text-[10px] text-[var(--theme-text-secondary)]">
                  Plage sur {ratingScale}
                </p>
              </div>
              {isRatingFiltered && (
                <button
                  type="button"
                  onClick={() => setRatingRange([0, ratingScale])}
                  className="font-outfit text-[10px] font-medium text-[var(--theme-accent)] hover:underline"
                >
                  Réinitialiser
                </button>
              )}
            </div>

            <div className="rounded-2xl border border-[var(--theme-border)] bg-[color-mix(in_srgb,var(--theme-text)_4%,transparent)] px-4 pb-4 pt-3">
              <div className="flex items-center justify-between font-outfit text-[12px] font-semibold text-[var(--theme-text)]">
                <span>{String(ratingRange[0]).replace('.', ',')}</span>
                <span>{String(ratingRange[1]).replace('.', ',')}</span>
              </div>

              <div className="relative mx-2 mt-4 h-7 touch-pan-x">
                <div className="absolute left-0 right-0 top-3 h-1 rounded-full bg-[color-mix(in_srgb,var(--theme-text)_12%,transparent)]" />
                <div
                  className="absolute top-3 h-1 rounded-full bg-[var(--theme-accent)]"
                  style={{
                    left: `${(ratingRange[0] / ratingScale) * 100}%`,
                    right: `${100 - (ratingRange[1] / ratingScale) * 100}%`,
                  }}
                />
                {[0, 1].map((boundIndex) => {
                  const isMinNearMax = boundIndex === 0 && ratingRange[0] >= ratingScale - 0.5;
                  const zClass =
                    activeThumb === boundIndex
                      ? 'z-[5]'
                      : isMinNearMax
                        ? 'z-[4]'
                        : boundIndex === 0
                          ? 'z-[2]'
                          : 'z-[3]';
                  return (
                    <input
                      key={boundIndex}
                      type="range"
                      min="0"
                      max={ratingScale}
                      step="0.5"
                      value={ratingRange[boundIndex]}
                      onPointerDown={() => setActiveThumb(boundIndex)}
                      onFocus={() => setActiveThumb(boundIndex)}
                      aria-label={boundIndex === 0 ? 'Note minimale' : 'Note maximale'}
                      aria-valuetext={`${boundIndex === 0 ? 'Note minimale' : 'Note maximale'} : ${String(ratingRange[boundIndex]).replace('.', ',')} sur ${ratingScale}`}
                      onChange={(event) => {
                        const nextValue = Number(event.target.value);
                        setRatingRange((current) =>
                          boundIndex === 0
                            ? [Math.min(nextValue, current[1]), current[1]]
                            : [current[0], Math.max(nextValue, current[0])]
                        );
                      }}
                      className={`rating-range-input absolute inset-0 top-1 h-5 w-full ${zClass}`}
                    />
                  );
                })}
              </div>

              <div className="mt-1 flex justify-between font-outfit text-[9px] text-[var(--theme-text-secondary)]">
                <span>0</span>
                <span>{ratingScale}</span>
              </div>

              {/* Raccourcis rapides de note */}
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--theme-border)]/40 pt-3">
                {ratingPresets.map((preset) => {
                  const isSelected =
                    ratingRange[0] === preset.range[0] && ratingRange[1] === preset.range[1];
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setRatingRange(preset.range)}
                      className={`rounded-lg border px-2.5 py-1 font-outfit text-[10px] font-medium transition active:scale-95 ${
                        isSelected
                          ? 'border-[var(--theme-accent)]/60 bg-[color-mix(in_srgb,var(--theme-accent)_14%,transparent)] text-[var(--theme-text)]'
                          : 'border-[var(--theme-border)] bg-transparent text-[var(--theme-text-secondary)] hover:bg-[color-mix(in_srgb,var(--theme-text)_6%,transparent)]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 4. Genre */}
          {availableGenres.length > 0 && (
            <section className="mt-6 border-t border-[var(--theme-border)]/50 pt-5">
              <div className="mb-3 flex items-end justify-between gap-3">
                <div>
                  <h3 className="font-outfit text-[13px] font-semibold text-[var(--theme-text)]">
                    Genre
                  </h3>
                  <p className="mt-0.5 font-outfit text-[10px] text-[var(--theme-text-secondary)]">
                    Plusieurs choix possibles
                  </p>
                </div>
                {activeGenres.size > 0 && (
                  <span className="font-outfit text-[10px] font-medium text-[var(--theme-accent)]">
                    {activeGenres.size} choisi{activeGenres.size > 1 ? 's' : ''}
                  </span>
                )}
              </div>
              {availableGenres.length > 8 && (
                <label className="mb-3 flex h-10 items-center gap-2 rounded-xl border border-[var(--theme-border)] bg-[color-mix(in_srgb,var(--theme-text)_4%,transparent)] px-3 text-[var(--theme-text-secondary)] focus-within:border-[var(--theme-accent)]">
                  <Search size={14} />
                  <input
                    value={genreQuery}
                    onChange={(event) => setGenreQuery(event.target.value)}
                    placeholder="Rechercher un genre"
                    className="min-w-0 flex-1 bg-transparent font-outfit text-[12px] text-[var(--theme-text)] outline-none placeholder:text-[var(--theme-text-secondary)]"
                  />
                  {genreQuery && (
                    <button
                      type="button"
                      onClick={() => setGenreQuery('')}
                      aria-label="Effacer la recherche de genre"
                      className="text-[var(--theme-text-secondary)] hover:text-[var(--theme-text)]"
                    >
                      <X size={13} />
                    </button>
                  )}
                </label>
              )}
              <div className="flex flex-wrap gap-2">
                {visibleGenres.map((genre) => {
                  const active = activeGenres.has(genre);
                  return (
                    <button
                      key={genre}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleGenre(genre)}
                      className={`inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 font-outfit text-[11px] font-medium transition active:scale-[0.98] ${
                        active
                          ? 'border-[var(--theme-accent)]/60 bg-[color-mix(in_srgb,var(--theme-accent)_14%,transparent)] text-[var(--theme-text)]'
                          : 'border-[var(--theme-border)] bg-[color-mix(in_srgb,var(--theme-text)_4%,transparent)] text-[var(--theme-text-secondary)] hover:bg-[color-mix(in_srgb,var(--theme-text)_7%,transparent)]'
                      }`}
                    >
                      <span className="max-w-[12rem] truncate">{genre}</span>
                      <span
                        className={`text-[9px] ${
                          active ? 'text-[var(--theme-accent)]' : 'text-[var(--theme-text-secondary)]'
                        }`}
                      >
                        {genreCounts[genre] || 0}
                      </span>
                    </button>
                  );
                })}
                {shouldCollapseGenres && (
                  <button
                    type="button"
                    onClick={() => setShowAllGenres(true)}
                    className="inline-flex min-h-9 items-center rounded-xl border border-dashed border-[var(--theme-border)] px-3 font-outfit text-[11px] font-medium text-[var(--theme-accent)] transition hover:bg-[color-mix(in_srgb,var(--theme-text)_4%,transparent)]"
                  >
                    + {hiddenGenresCount} autre{hiddenGenresCount > 1 ? 's' : ''}
                  </button>
                )}
                {visibleGenres.length === 0 && (
                  <p className="py-2 font-outfit text-[11px] text-[var(--theme-text-secondary)]">
                    Aucun genre trouvé.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* 5. Années */}
          <section className="mt-6 border-t border-[var(--theme-border)]/50 pt-5">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h3 className="font-outfit text-[13px] font-semibold text-[var(--theme-text)]">
                  Année de séance
                </h3>
                <p className="mt-0.5 font-outfit text-[10px] text-[var(--theme-text-secondary)]">
                  Plusieurs années possibles
                </p>
              </div>
              {activeYears.size > 0 && (
                <span className="font-outfit text-[10px] font-medium text-[var(--theme-accent)]">
                  {activeYears.size} choisie{activeYears.size > 1 ? 's' : ''}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {availableYears.map((year) => (
                <YearToggle
                  key={year}
                  year={year}
                  active={activeYears.has(year)}
                  count={yearCounts[year]}
                  onClick={() => toggleYear(year)}
                />
              ))}
            </div>
          </section>
        </div>

        {/* Footer fixe avec Effacer + CTA principal intelligent */}
        <div className="shrink-0 border-t border-[var(--theme-border)] bg-[var(--theme-surface)] px-5 pb-3 pt-3 sm:px-7">
          <div className="flex items-center gap-3">
            {totalActive > 0 && (
              <button
                type="button"
                onClick={onReset}
                className="min-h-12 shrink-0 rounded-2xl border border-[var(--theme-border)] px-4 font-outfit text-[12px] font-semibold text-[var(--theme-text-secondary)] transition hover:bg-[color-mix(in_srgb,var(--theme-text)_6%,transparent)] hover:text-[var(--theme-text)] active:scale-[0.98]"
              >
                Effacer ({totalActive})
              </button>
            )}
            <button
              type="button"
              onClick={resultCount === 0 && totalActive > 0 ? onReset : onClose}
              className={`flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-4 font-outfit text-[13px] font-semibold shadow-lg transition active:scale-[0.99] ${
                resultCount === 0
                  ? 'border border-[var(--theme-border)] bg-[color-mix(in_srgb,var(--theme-text)_8%,transparent)] text-[var(--theme-text)] shadow-none hover:bg-[color-mix(in_srgb,var(--theme-text)_12%,transparent)]'
                  : 'bg-[var(--theme-accent)] text-[var(--theme-action-ink)] hover:brightness-105'
              }`}
            >
              {resultCount === 0
                ? totalActive > 0
                  ? '0 séance · Réinitialiser les filtres'
                  : 'Aucune séance'
                : `Afficher ${resultCount} séance${resultCount === 1 ? '' : 's'}`}
            </button>
          </div>
          <p className="mt-2 text-center font-outfit text-[10px] text-[var(--theme-text-secondary)]">
            sur {totalCount} au total
          </p>
        </div>
      </div>
    </>
  );
}

/* ── Inline search bar ─────────────────────────────────────────────── */

function InlineSearchBar({ isOpen, searchQuery, setSearchQuery, onOpen, onClose }) {
  const inputRef = useRef(null);
  useEffect(() => {
    if (isOpen && inputRef.current) {
      const t = setTimeout(() => inputRef.current?.focus(), 50);
      return () => clearTimeout(t);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const sharedPill = {
    height: '2.125rem',
    backgroundColor: 'color-mix(in srgb, var(--theme-surface) 80%, transparent)',
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
    border: `1px solid ${isOpen ? 'var(--theme-accent)' : 'var(--theme-border)'}`,
    transition: 'all 300ms cubic-bezier(0.4,0,0.2,1)',
  };

  /* ── État fermé : bouton rond parfait ── */
  if (!isOpen) {
    return (
      <button
        onClick={onOpen}
        type="button"
        aria-label="Ouvrir la recherche"
        className="flex-shrink-0 flex items-center justify-center active:scale-90 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
        style={{
          ...sharedPill,
          width: '2.125rem',
          borderRadius: '50%',
          color: 'var(--theme-text)',
        }}
      >
        <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      </button>
    );
  }

  /* ── État ouvert : barre expandée ── */
  return (
    <div
      className="history-header-search-open flex items-center gap-1"
      style={{
        ...sharedPill,
        borderRadius: '999px',
        paddingLeft: '0.75rem',
        paddingRight: '0.375rem',
        minWidth: 0,
      }}
    >
      <svg
        width="15" height="15"
        fill="none" stroke="currentColor" viewBox="0 0 24 24"
        style={{ flexShrink: 0, color: 'var(--theme-accent)' }}
      >
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
      <input
        ref={inputRef}
        type="text"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        aria-label="Rechercher un film, un genre, une note ou une séance"
        placeholder="Film, genre, note…"
        className="inline-search-input bg-transparent outline-none font-outfit text-xs flex-1 min-w-0"
        style={{
          color: 'var(--theme-text)',
          WebkitTextFillColor: 'var(--theme-text)',
          caretColor: 'var(--theme-accent)',
        }}
      />
      <button
        onClick={() => { setSearchQuery(''); onClose(); }}
        type="button"
        aria-label="Effacer la recherche et fermer"
        className="flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center active:scale-90 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
        style={{ color: 'var(--theme-text-secondary)' }}
      >
        <X size={13} strokeWidth={2.5} />
      </button>
    </div>
  );
}

/* ── Header right ──────────────────────────────────────────────────── */

function HistoryHeaderRight({
  isSearchOpen,
  isFilterOpen,
  searchQuery,
  setSearchQuery,
  totalActiveFilters,
  viewMode,
  setViewMode,
  onSearchOpen,
  onSearchClose,
  onFilterToggle,
}) {
  const isFilterHighlighted = totalActiveFilters > 0 || isFilterOpen;

  return (
    <div
      className="history-header-actions flex items-center gap-1"
      style={{
        width: 'auto',
        transition: 'width 300ms cubic-bezier(0.4,0,0.2,1)',
        justifyContent: 'flex-end',
        overflow: 'visible',
      }}
    >
      {!isSearchOpen && (
        <div
          className="flex items-center rounded-full border p-0.5 backdrop-blur-md"
          role="group"
          aria-label="Présentation du journal"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--theme-surface) 80%, transparent)',
            borderColor: 'var(--theme-border)',
            color: 'var(--theme-text)',
          }}
        >
          <button
            type="button"
            onClick={() => setViewMode('list')}
            aria-label="Afficher le journal en liste"
            aria-pressed={viewMode === 'list'}
            className="flex h-7 w-7 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
            style={{
              background: viewMode === 'list' ? 'var(--theme-accent-muted)' : 'transparent',
              color: viewMode === 'list' ? 'var(--theme-accent)' : 'var(--theme-text-secondary)',
            }}
          >
            <List size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            aria-label="Afficher le journal en grille d’affiches"
            aria-pressed={viewMode === 'grid'}
            className="flex h-7 w-7 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
            style={{
              background: viewMode === 'grid' ? 'var(--theme-accent-muted)' : 'transparent',
              color: viewMode === 'grid' ? 'var(--theme-accent)' : 'var(--theme-text-secondary)',
            }}
          >
            <Grid2X2 size={14} aria-hidden="true" />
          </button>
        </div>
      )}
      {!isSearchOpen && (
        <button
          onClick={onFilterToggle}
          type="button"
          aria-label={`Ouvrir les filtres${totalActiveFilters ? `, ${totalActiveFilters} actifs` : ''}`}
          aria-haspopup="dialog"
          aria-expanded={isFilterOpen}
          aria-controls="history-filter-drawer"
          className="relative flex-shrink-0 flex items-center justify-center active:scale-90 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
          style={{
            width: '2.125rem',
            height: '2.125rem',
            borderRadius: '50%',
            color: isFilterHighlighted ? 'var(--theme-accent)' : 'var(--theme-text)',
            background: isFilterOpen
              ? 'color-mix(in srgb, var(--theme-accent-muted) 85%, var(--theme-surface))'
              : 'color-mix(in srgb, var(--theme-surface) 80%, transparent)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            border: `1px solid ${isFilterHighlighted ? 'var(--theme-accent)' : 'var(--theme-border)'}`,
            cursor: 'pointer',
          }}
        >
          <SlidersHorizontal size={16} strokeWidth={2.5} />
          {totalActiveFilters > 0 && (
            <span
              className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 rounded-full flex items-center justify-center text-[9px] font-black px-1"
              style={{
                background: 'var(--theme-action-bg)',
                color: 'var(--theme-action-ink)',
              }}
            >
              {totalActiveFilters}
            </span>
          )}
        </button>
      )}
      <InlineSearchBar
        isOpen={isSearchOpen}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onOpen={onSearchOpen}
        onClose={onSearchClose}
      />
    </div>
  );
}

/* ── Main History ──────────────────────────────────────────────────── */

export function History({
  historyData = [],
  ratingScale = 5,
  historyStatus = 'idle',
  historyError = '',
  isLoadingHistory = false,
  onRetryHistory,
  isScanning = false,
  scanError = '',
  onRetryScan,
  setSelectedFilm,
  displayCount,
  scrollY = 0,
  onHeaderTitle,
  onHeaderRight,
  token,
  spreadsheetId,
  onPosterSaved,
  onTmdbResolved,
}) {
  const posterInputRef = useRef(null);
  const posterFilmRef = useRef(null);
  const [uploadingPosterRow, setUploadingPosterRow] = useState(null);
  const [posterUploadError, setPosterUploadError] = useState('');
  const [tmdbLookupStatuses, setTmdbLookupStatuses] = useState({});
  const tmdbLookupStartedRef = useRef(new Set());
  const mountedRef = useRef(true);
  const [activeTypes, setActiveTypes] = useState(new Set());
  const [activeYears, setActiveYears] = useState(new Set());
  const [activeGenres, setActiveGenres] = useState(new Set());
  const [ratingRange, setRatingRange] = useState([0, Number(ratingScale) || 5]);
  const [sortDirection, setSortDirection] = useState('desc');
  const [viewMode, setViewMode] = useState('list');
  const [searchQuery,  setSearchQuery]  = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  useEffect(() => {
    setRatingRange([0, Number(ratingScale) || 5]);
  }, [ratingScale]);

  const openPosterPicker = (film) => {
    if (uploadingPosterRow !== null) return;
    posterFilmRef.current = film;
    setPosterUploadError('');
    posterInputRef.current?.click();
  };

  const handlePosterFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    const film = posterFilmRef.current;
    if (!file || !film) return;
    setUploadingPosterRow(film.sheetRow);
    setPosterUploadError('');
    try {
      const url = await uploadPosterFile(file);
      await updatePosterInSheet(token, spreadsheetId, film.sheetRow, url);
      onPosterSaved?.(film, url);
    } catch (error) {
      setPosterUploadError(error?.message || 'Impossible d’ajouter cette affiche. Réessaie.');
    } finally {
      setUploadingPosterRow(null);
      posterFilmRef.current = null;
    }
  };

  const toggleType = useCallback((id) => {
    setActiveTypes(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  const toggleYear = useCallback((y) => {
    setActiveYears(prev => {
      const next = new Set(prev);
      next.has(y) ? next.delete(y) : next.add(y);
      return next;
    });
  }, []);

  const toggleGenre = useCallback((genre) => {
    setActiveGenres(prev => {
      const next = new Set(prev);
      next.has(genre) ? next.delete(genre) : next.add(genre);
      return next;
    });
  }, []);

  const ratingRangeActive = ratingRange[0] !== 0 || ratingRange[1] !== (Number(ratingScale) || 5);
  const totalActiveFilters = activeTypes.size + activeYears.size + activeGenres.size + Number(ratingRangeActive);
  const hasActiveCriteria = Boolean(searchQuery.trim()) || totalActiveFilters > 0 || ratingRangeActive;

  const handleSearchOpen  = useCallback(() => { setIsFilterOpen(false); setIsSearchOpen(true); }, []);
  const handleSearchClose = useCallback(() => setIsSearchOpen(false), []);
  const handleFilterToggle = useCallback(() => { setIsSearchOpen(false); setIsFilterOpen((open) => !open); }, []);

  /* ── Available years ── */
  const availableYears = useMemo(() =>
    [...new Set(historyData.map(f => getHistoryYear(f.date)).filter(Boolean))].sort((a, b) => b - a),
  [historyData]);

  const availableGenres = useMemo(() => [...new Set(
    historyData.map(f => String(f.genre ?? '').trim()).filter(Boolean)
  )].sort((a, b) => a.localeCompare(b, 'fr')), [historyData]);

  const genreCounts = useMemo(() => {
    const counts = {};
    historyData.forEach((film) => {
      const genre = String(film.genre ?? '').trim();
      if (genre) counts[genre] = (counts[genre] || 0) + 1;
    });
    return counts;
  }, [historyData]);

  /* ── Counts (sur données non filtrées) ── */
  const typeCounts = useMemo(() => ({
    coeur:    historyData.filter(f => isMarked(f.coupDeCoeur)).length,
    capucine: historyData.filter(f => isMarked(f.capucine)).length,
    note4:    historyData.filter(f => parseFilmNote(f.note) >= getHighRatingThreshold(ratingScale)).length,
  }), [historyData, ratingScale]);

  const yearCounts = useMemo(() => {
    const counts = {};
    historyData.forEach(f => {
      const y = getHistoryYear(f.date);
      if (y) counts[y] = (counts[y] || 0) + 1;
    });
    return counts;
  }, [historyData]);

  /* ── Filtered + sorted — logique AND stricte ── */
  const filteredData = useMemo(() => {
    let data = [...historyData];

    const queryTerms = normalizeSearchText(searchQuery).split(/\s+/).filter(Boolean);
    if (queryTerms.length) {
      data = data.filter(f => {
        const note = String(f.note ?? '');
        const fields = [
          f.titre, f.genre, note, note.replace(',', '.'), f.date, f.salle,
          f.siege, f.langue, f.commentaire, f.heure, f.numero,
          isMarked(f.coupDeCoeur) ? 'coup de coeur favori' : '',
          isMarked(f.capucine) ? 'capucines' : '',
        ];
        const searchable = normalizeSearchText(fields.join(' '));
        return queryTerms.every(term => searchable.includes(term));
      });
    }

    // Types : AND strict entre les filtres cochés
    if (activeTypes.has('coeur'))    data = data.filter(f => isMarked(f.coupDeCoeur));
    if (activeTypes.has('capucine')) data = data.filter(f => isMarked(f.capucine));
    if (activeTypes.has('note4'))    data = data.filter(f => parseFilmNote(f.note) >= getHighRatingThreshold(ratingScale));

    if (ratingRange[0] !== 0 || ratingRange[1] !== (Number(ratingScale) || 5)) {
      data = data.filter((film) => {
        const note = parseFilmNote(film.note);
        return Number.isFinite(note) && note >= ratingRange[0] && note <= ratingRange[1];
      });
    }

    // Genres : OR entre les genres choisis, AND avec les autres filtres.
    if (activeGenres.size > 0) {
      const selectedGenres = new Set([...activeGenres].map(normalizeSearchText));
      data = data.filter(f => selectedGenres.has(normalizeSearchText(f.genre)));
    }

    // Années : OR dans la sélection des années (si aucune = tout passe)
    if (activeYears.size > 0) {
      data = data.filter(f => {
        const y = getHistoryYear(f.date);
        return activeYears.has(y);
      });
    }

    return data.sort((a, b) => (parseHistoryDate(a.date) - parseHistoryDate(b.date)) * (sortDirection === 'asc' ? 1 : -1));
  }, [historyData, activeTypes, activeYears, activeGenres, searchQuery, ratingRange, ratingScale, sortDirection]);

  /* ── Grouped by month ── */
  const groupedByMonth = useMemo(() => {
    const groups = {};
    filteredData.slice(0, displayCount).forEach(film => {
      const parts = film.date.split('/');
      const name  = new Intl.DateTimeFormat('fr-FR', { month: 'long' }).format(new Date(parts[2], parseInt(parts[1]) - 1));
      const key   = `${name} ${parts[2]}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(film);
    });
    return Object.entries(groups);
  }, [filteredData, displayCount]);

  const visibleHistoryFilms = useMemo(
    () => groupedByMonth.flatMap(([, films]) => films),
    [groupedByMonth],
  );

  const repeatCountByFilm = useMemo(() => {
    const counts = new Map();
    historyData.forEach((film) => {
      const key = normalizeSearchText(film?.titre);
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    });
    return counts;
  }, [historyData]);

  useEffect(() => {
    const needsLookup = visibleHistoryFilms.filter((film) => {
      const rowKey = String(film.sheetRow || '');
      const hasTmdbPosterWithoutId = /image\.tmdb\.org\/t\/p\//i.test(String(film.affiche || ''));
      return rowKey && !tmdbLookupStartedRef.current.has(rowKey)
        && !film.tmdbId && (!film.affiche || hasTmdbPosterWithoutId);
    });
    if (needsLookup.length === 0) return;

    needsLookup.forEach((film) => {
      const rowKey = String(film.sheetRow);
      tmdbLookupStartedRef.current.add(rowKey);
      setTmdbLookupStatuses((current) => ({ ...current, [rowKey]: 'searching' }));
    });

    const resolveInBatches = async () => {
      for (let index = 0; index < needsLookup.length; index += 3) {
        const batch = needsLookup.slice(index, index + 3);
        await Promise.all(batch.map(async (film) => {
          const rowKey = String(film.sheetRow);
          const year = String(film.date || '').match(/\b(?:19|20)\d{2}\b/)?.[0];
          try {
            const match = await searchMovieByTitle(film.titre, year);
            if (!mountedRef.current) return;
            if (match?.tmdbId) {
              await updateTmdbMetadataInSheet(token, spreadsheetId, film.sheetRow, match);
              if (!mountedRef.current) return;
              onTmdbResolved?.(film, match);
              setTmdbLookupStatuses((current) => ({ ...current, [rowKey]: match.affiche ? 'found' : 'no-poster' }));
            } else {
              setTmdbLookupStatuses((current) => ({ ...current, [rowKey]: 'missing' }));
            }
          } catch (error) {
            console.warn(`Recherche TMDB impossible pour « ${film.titre} » :`, error);
            tmdbLookupStartedRef.current.delete(rowKey);
            if (mountedRef.current) setTmdbLookupStatuses((current) => ({ ...current, [rowKey]: 'error' }));
          }
        }));
      }
    };
    void resolveInBatches();
  }, [visibleHistoryFilms, token, spreadsheetId, onTmdbResolved]);

  /* ── Titre dynamique ── */
  useEffect(() => {
    const sentinels = document.querySelectorAll('[data-month-sentinel]');
    if (!sentinels.length) return;
    const firstMonth = sentinels[0].getAttribute('data-month-sentinel');
    let active = firstMonth;
    sentinels.forEach(el => {
      const rect = el.getBoundingClientRect();
      if (rect.top <= 1) active = el.getAttribute('data-month-sentinel');
    });
    onHeaderTitle?.(active ? active.charAt(0).toUpperCase() + active.slice(1) : active);
  }, [scrollY, onHeaderTitle]);

  /* ── Header right ── */
  useEffect(() => {
    onHeaderRight?.(
      <HistoryHeaderRight
        isSearchOpen={isSearchOpen}
        isFilterOpen={isFilterOpen}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        totalActiveFilters={totalActiveFilters}
        viewMode={viewMode}
        setViewMode={setViewMode}
        onSearchOpen={handleSearchOpen}
        onSearchClose={handleSearchClose}
        onFilterToggle={handleFilterToggle}
      />
    );
  }, [isSearchOpen, isFilterOpen, searchQuery, totalActiveFilters, viewMode, onHeaderRight, handleSearchOpen, handleSearchClose, handleFilterToggle]);

  /* ── Render ── */
  return (
    <div className="ticket-posters bg-transparent text-[var(--theme-text)] font-outfit min-h-full overflow-x-hidden">
      {(isLoadingHistory || historyStatus === 'loading') && historyData.length > 0 && (
        <div style={{ paddingTop: PAGE_PADDING_TOP }}>
          <DataStateNotice compact kind="loading" title="Actualisation du journal" message="Tes séances déjà chargées restent visibles." />
        </div>
      )}
      {historyStatus === 'error' && (
        <div style={{ paddingTop: PAGE_PADDING_TOP }}>
          <DataStateNotice compact kind="error" title="Impossible d’actualiser le journal" message={historyError || 'Vérifie ta connexion Google puis réessaie.'} actionLabel="Réessayer" onAction={onRetryHistory} />
        </div>
      )}
      {scanError && (
        <div style={{ paddingTop: PAGE_PADDING_TOP }}>
          <DataStateNotice compact kind="error" title="Lecture des séances impossible" message={scanError} actionLabel="Réessayer" onAction={onRetryScan} />
        </div>
      )}
      {isScanning && !scanError && (
        <div style={{ paddingTop: PAGE_PADDING_TOP }}>
          <DataStateNotice compact kind="loading" title="Recherche des séances en cours" message="Je vérifie les confirmations dans Gmail." />
        </div>
      )}
      {historyData.length === 0 && historyStatus === 'loading' && (
        <div style={{ paddingTop: PAGE_PADDING_TOP }}>
          <DataStateNotice kind="loading" title="Chargement de ton journal" message="Tes séances vont apparaître ici." />
        </div>
      )}
      {historyData.length === 0 && historyStatus === 'error' && (
        <div style={{ paddingTop: PAGE_PADDING_TOP }}>
          <DataStateNotice kind="error" title="Ton journal est indisponible" message={historyError || 'Vérifie ta connexion Google puis réessaie.'} actionLabel="Réessayer" onAction={onRetryHistory} />
        </div>
      )}
      {historyData.length === 0 && historyStatus === 'success' && !hasActiveCriteria && (
        <div style={{ paddingTop: PAGE_PADDING_TOP }}>
          <DataStateNotice kind="empty" title="Ton histoire cinéma commence ici" message="Les séances enregistrées apparaîtront dans cette timeline." />
        </div>
      )}
      {hasActiveCriteria && (
        <section
          aria-label="Résultats de recherche et filtres actifs"
          className="px-5 pb-4"
          style={{ paddingTop: PAGE_PADDING_TOP }}
        >
          <div className="flex items-baseline justify-between gap-3 mb-3">
            <p className="font-outfit text-[13px] font-semibold">
              {filteredData.length} séance{filteredData.length === 1 ? '' : 's'} trouvée{filteredData.length === 1 ? '' : 's'}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveTypes(new Set());
                setActiveYears(new Set());
                setActiveGenres(new Set());
                setRatingRange([0, Number(ratingScale) || 5]);
              }}
              className="flex-shrink-0 font-outfit text-[11px] font-semibold"
              style={{ color: 'var(--theme-accent)' }}
            >
              Tout effacer
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {searchQuery.trim() && (
              <button type="button" onClick={() => setSearchQuery('')} aria-label={`Retirer la recherche ${searchQuery.trim()}`} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-outfit text-[11px]" style={{ background: 'color-mix(in srgb, var(--theme-accent) 14%, transparent)', color: 'var(--theme-text)' }}>
                « {searchQuery.trim()} » <X size={12} />
              </button>
            )}
            {FILTER_DEFS.filter(({ id }) => activeTypes.has(id)).map((def) => (
              <button key={def.id} type="button" onClick={() => toggleType(def.id)} aria-label={`Retirer le filtre ${def.id === 'note4' ? getRatingFilterLabel(ratingScale) : def.label}`} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-outfit text-[11px]" style={{ background: 'color-mix(in srgb, var(--theme-text) 8%, transparent)', color: 'var(--theme-text)' }}>
                {def.id === 'note4' ? getRatingFilterLabel(ratingScale) : def.label} <X size={12} />
              </button>
            ))}
            {[...activeYears].sort((a, b) => b.localeCompare(a)).map((year) => (
              <button key={year} type="button" onClick={() => toggleYear(year)} aria-label={`Retirer l'année ${year}`} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-outfit text-[11px]" style={{ background: 'color-mix(in srgb, var(--theme-text) 8%, transparent)', color: 'var(--theme-text)' }}>
                {year} <X size={12} />
              </button>
            ))}
            {ratingRangeActive && (
              <button type="button" onClick={() => setRatingRange([0, Number(ratingScale) || 5])} aria-label="Retirer le filtre de note" className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-outfit text-[11px]" style={{ background: 'color-mix(in srgb, var(--theme-text) 8%, transparent)', color: 'var(--theme-text)' }}>
                Note {String(ratingRange[0]).replace('.', ',')}–{String(ratingRange[1]).replace('.', ',')} <X size={12} />
              </button>
            )}
            {[...activeGenres].sort((a, b) => a.localeCompare(b, 'fr')).map((genre) => (
              <button key={genre} type="button" onClick={() => toggleGenre(genre)} aria-label={`Retirer le genre ${genre}`} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-outfit text-[11px]" style={{ background: 'color-mix(in srgb, var(--theme-text) 8%, transparent)', color: 'var(--theme-text)' }}>
                {genre} <X size={12} />
              </button>
            ))}
          </div>
        </section>
      )}

      {groupedByMonth.length === 0 && hasActiveCriteria ? (
        <div className="flex flex-col items-center justify-center opacity-20" style={{ paddingTop: 'var(--header-total-height, 96px)', minHeight: '60vh' }}>
          <Ticket size={48} className="mb-2" />
          <p className="font-galinoy text-4xl capitalize italic">
            Aucun résultat
          </p>
        </div>
      ) : (
        groupedByMonth.map(([month, films], monthIdx) => {
          const isFirstMonth = monthIdx === 0;
          return (
            <section
              key={month}
              style={{
                position: 'relative',
                paddingTop: isFirstMonth && !hasActiveCriteria
                  ? PAGE_PADDING_TOP
                  : undefined,
              }}
            >
              <div
                data-month-sentinel={month}
                style={{ position: 'absolute', top: 0, height: 0, visibility: 'hidden', pointerEvents: 'none' }}
                aria-hidden="true"
              />
              {!isFirstMonth && (
                <div className="px-5 pt-8 pb-3">
                  <p className="font-outfit text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--theme-text)] opacity-45">
                    {month}
                  </p>
                </div>
              )}
              <div className={viewMode === 'grid' ? 'grid grid-cols-3 gap-x-3 gap-y-6 px-5 sm:grid-cols-4 md:grid-cols-6' : ''}>
                {films.map((film, idx) => {
                  const isHero        = isFirstMonth && idx === 0;
                  const rowKey = String(film.sheetRow || '');
                  const tmdbLookupStatus = tmdbLookupStatuses[rowKey] || (film.tmdbId && !film.affiche ? 'no-poster' : '');
                  const canAddPoster = !film.affiche && tmdbLookupStatus === 'missing';
                  const onAddPoster = canAddPoster ? () => openPosterPicker(film) : undefined;
                  const isFavorite = isMarked(film.coupDeCoeur);
const isListHero = viewMode === 'list' && isHero; // le hero reste inchangé

if (isFavorite && !isListHero) {
  return (
    <FavoriteCard
      key={film.sheetRow || `${film.titre}-${film.date}-${idx}`}
      film={film}
      className={viewMode === 'grid' ? 'col-span-full -mx-5' : ''}
      repeatCount={repeatCountByFilm.get(normalizeSearchText(film?.titre)) || 0}
      onClick={() => setSelectedFilm(film)}
      onAddPoster={onAddPoster}
      isUploadingPoster={uploadingPosterRow === film.sheetRow}
      tmdbLookupStatus={tmdbLookupStatus}
    />
  );
}
                  if (viewMode === 'grid') {
                    return <PosterGridCard key={film.sheetRow || `${film.titre}-${film.date}-${idx}`} film={film} repeatCount={repeatCountByFilm.get(normalizeSearchText(film?.titre)) || 0} onClick={() => setSelectedFilm(film)} />;
                  }
                  if (isHero) {
                    return <FeatureCard key={idx} film={film} repeatCount={repeatCountByFilm.get(normalizeSearchText(film?.titre)) || 0} onClick={() => setSelectedFilm(film)} onAddPoster={onAddPoster} isUploadingPoster={uploadingPosterRow === film.sheetRow} tmdbLookupStatus={tmdbLookupStatus} isHero />;
                  }
                  return (
                    <div key={idx} className="px-5">
                      <StandardRow
                        film={film}
                        onClick={() => setSelectedFilm(film)}
                        onAddPoster={onAddPoster}
                        isUploadingPoster={uploadingPosterRow === film.sheetRow}
                        tmdbLookupStatus={tmdbLookupStatus}
                        repeatCount={repeatCountByFilm.get(normalizeSearchText(film?.titre)) || 0}
                        showSeparator={!!films[idx + 1]}
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })
      )}

      <div style={{ height: 'calc(env(safe-area-inset-bottom, 0px) + 2rem)' }} />

      <FilterDrawer
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        activeTypes={activeTypes}
        toggleType={toggleType}
        activeYears={activeYears}
        toggleYear={toggleYear}
        availableYears={availableYears}
        availableGenres={availableGenres}
        activeGenres={activeGenres}
        toggleGenre={toggleGenre}
        ratingScale={Number(ratingScale) || 5}
        ratingRange={ratingRange}
        setRatingRange={setRatingRange}
        sortDirection={sortDirection}
        setSortDirection={setSortDirection}
        yearCounts={yearCounts}
        genreCounts={genreCounts}
        typeCounts={typeCounts}
        totalActive={totalActiveFilters}
        resultCount={filteredData.length}
        totalCount={historyData.length}
        onReset={() => { setActiveTypes(new Set()); setActiveYears(new Set()); setActiveGenres(new Set()); setRatingRange([0, Number(ratingScale) || 5]); }}
      />

      <input ref={posterInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handlePosterFile} />
      {uploadingPosterRow !== null && <div role="status" className="fixed bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/75 px-4 py-2.5 font-outfit text-xs text-white shadow-xl" style={{ zIndex: UI_LAYERS.uploadNotice }}><LoaderCircle size={15} className="animate-spin"/> Téléversement de l’affiche…</div>}
      {posterUploadError && <div role="alert" className="fixed bottom-5 left-1/2 -translate-x-1/2 rounded-2xl bg-red-950/90 px-4 py-3 font-outfit text-xs text-white shadow-xl" style={{ zIndex: UI_LAYERS.uploadNotice }}>{posterUploadError}</div>}
    </div>
  );
}
