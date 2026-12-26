import { useEffect, useRef, useState } from 'react';
import { ChevronDown, MessageCircle, Search } from 'lucide-react';
import { filmKey, findFilm, getPosterUrl, isEligible, rankOf } from './rankingData';
import './PuzzleBoard.css';

export default function PuzzleBoard({ films, list, slots, limit, usedBy, onChange, onEdit, onBrowse }) {
  const [drag, setDrag] = useState(null);
  const [open, setOpen] = useState(true);
  const justDragged = useRef(false);
  const cleanup = useRef(() => {});
  useEffect(() => () => cleanup.current(), []);

  const full = slots.length >= limit;
  useEffect(() => { setOpen(!full); }, [full]);
  const reserve = films
    .filter((f) => isEligible(f, list) && !usedBy(f))
    .sort((a, b) => (list === 'top' ? b.rating - a.rating : a.rating - b.rating));

  // Poser un tirage : insertion s'il reste une case, remplacement si la planche est pleine.
  const place = (film, at = slots.length) => {
    const entry = { tmdbId: film.tmdbId, titleKey: film.titleKey, comment: '' };
    const next = [...slots];
    if (full) {
      if (at >= slots.length) return;
      next[at] = entry;
    } else next.splice(Math.min(at, slots.length), 0, entry);
    onChange(next);
    navigator.vibrate?.(12);
  };

  const reorder = (from, to) => {
    const target = Math.min(to, slots.length - 1);
    if (target === from) return;
    const next = [...slots];
    next.splice(target, 0, ...next.splice(from, 1));
    onChange(next);
    navigator.vibrate?.(12);
  };

  // Souris : glisser directement. Doigt : appui court pour soulever, sinon la page défile.
  const press = (event, source, image) => {
    if (event.button !== 0) return;
    cleanup.current();
    const touch = event.pointerType !== 'mouse';
    const start = { x: event.clientX, y: event.clientY };
    let point = start;
    let lifted = false;
    let over = null;
    let frame = 0;

    const show = () => setDrag({ source, image, over, ...point });
    const autoScroll = () => {
      const step = point.y < 130 ? -10 : source.slot !== undefined && point.y > window.innerHeight - 240 ? 10 : 0;
      if (step) window.scrollBy(0, step);
      frame = requestAnimationFrame(autoScroll);
    };
    const lift = () => {
      lifted = true;
      justDragged.current = true;
      navigator.vibrate?.(8);
      show();
      autoScroll();
    };
    const timer = touch ? setTimeout(lift, 220) : 0;

    const move = (e) => {
      point = { x: e.clientX, y: e.clientY };
      const far = Math.hypot(point.x - start.x, point.y - start.y) > 8;
      if (!lifted) {
        if (!far) return;
        if (touch) return stop();
        lift();
      }
      const cell = document.elementFromPoint(point.x, point.y)?.closest('[data-slot]');
      over = cell ? Number(cell.dataset.slot) : null;
      show();
    };
    const up = () => {
      if (lifted && over !== null) {
        if (source.slot !== undefined) reorder(source.slot, over);
        else place(source.film, over);
      }
      stop();
    };
    const block = (e) => { if (lifted) e.preventDefault(); };
    function stop() {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('touchmove', block);
      setDrag(null);
      setTimeout(() => { justDragged.current = false; }, 0);
    }
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('touchmove', block, { passive: false });
    cleanup.current = stop;
  };

  const tap = (action) => () => { if (!justDragged.current) action(); };

  return (
    <div className="pz" onContextMenu={(e) => e.preventDefault()}>
      <p className="pz-progress" role="status">
        {full && limit > 0 ? 'Planche complète, prête au tirage' : `${slots.length} sur ${limit} placés`}
      </p>

      <ol className="td-contact">
        {Array.from({ length: Math.max(limit, slots.length) }).map((_, i) => {
          const slot = slots[i];
          const film = slot && findFilm(films, slot);
          const rank = rankOf(i, list, films.length);
          const image = film?.affiche ? getPosterUrl(film.affiche) : null;
          const state = [
            rank === 1 && 'pz-first',
            drag?.over === i && 'pz-over',
            drag?.source.slot === i && 'pz-lifted',
          ].filter(Boolean).join(' ');
          return (
            <li key={slot ? `${film ? filmKey(film) : 'absent'}` : `vide-${i}`} data-slot={i} className={state}>
              <button
                type="button"
                className={slot ? '' : 'td-blank'}
                onPointerDown={slot ? (e) => press(e, { slot: i }, image) : undefined}
                onClick={tap(() => (slot ? onEdit(i) : onBrowse()))}
                aria-label={slot ? `Modifier ${film?.titre || 'le film'}, rang ${rank}` : `Choisir un film, rang ${rank}`}
              >
                <span className="td-view">
                  {image && <img src={image} alt="" draggable={false} />}
                  <span className="td-rank">{rank}</span>
                  {slot?.comment && <MessageCircle size={16} className="td-comment-mark" />}
                  {rank === 1 && full && (
                    <svg className="pz-circle" viewBox="0 0 100 100" aria-hidden="true">
                      <path d="M62 8C30 2 6 22 8 52s26 42 52 40 34-24 32-48S70 6 40 12" />
                    </svg>
                  )}
                </span>
                <span className="td-name">{slot ? film?.titre || 'Film introuvable' : ''}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <section className={`td-tray ${open ? '' : 'pz-closed'}`} aria-label="Réserve de films">
        <button type="button" className="pz-toggle" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Ranger la réserve' : 'Ouvrir la réserve'}>
          {open ? <ChevronDown size={18} /> : `Réserve (${reserve.length})`}
        </button>
        <button type="button" className="pz-search" onClick={onBrowse} disabled={full} aria-label="Rechercher un film">
          <Search size={20} />
        </button>
        {reserve.map((film) => {
          const image = film.affiche ? getPosterUrl(film.affiche) : null;
          return (
            <button
              key={filmKey(film)}
              type="button"
              className="pz-piece"
              onPointerDown={(e) => press(e, { film }, image)}
              onClick={tap(() => place(film))}
              aria-label={`Placer ${film.titre}`}
            >
              {image ? <img src={image} alt="" draggable={false} /> : <span>{film.titre}</span>}
            </button>
          );
        })}
        {!reserve.length && <p>Tous les films éligibles sont placés.</p>}
      </section>

      {drag && (
        <div className="pz-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          {drag.image && <img src={drag.image} alt="" />}
        </div>
      )}
    </div>
  );
}