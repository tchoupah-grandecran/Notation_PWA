import { useCallback, useEffect, useState } from 'react';
import { ChevronRight, Lock } from 'lucide-react';
import SeanceStoryTool from '../studio/seance/SeanceStoryTool';
import RecapTool from '../studio/monthly/MonthlyRecapTool';
import YearlyRankingTool from '../studio/topdown/YearlyRankingTool';
import { getUpcomingSessions, getSessionTime } from '../api';
import '../Studio.css';
import '../StudioHome.css';

const TITLES = { seance: 'Story Séance', recap: 'Récap du mois', topdown: 'TOP / DOWN' };

// Un nouvel outil = une ligne ici + son rendu plus bas.
const OTHER_TOOLS = [
  { id: 'recap', name: 'Récap du mois', detail: 'Tes séances et tes temps forts' },
  { id: 'topdown', name: 'TOP / DOWN annuel', detail: 'Tes meilleurs et tes pires films' },
];

const posterUrl = (url) => {
  if (!url) return null;
  const base = import.meta.env.DEV ? '/tmdb-proxy' : '/api/proxy-image';
  return `${base}?url=${encodeURIComponent(url)}`;
};

const formatSession = (film) => new Date(getSessionTime(film)).toLocaleString('fr-FR', {
  weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
});

export function Studio({ token, activeTool, onSelectTool, onLock, historyData, onHeaderRight, onHeaderTitle }) {
  const [sessions, setSessions] = useState(null);
  const [failed, setFailed] = useState(false);
  const [index, setIndex] = useState(0);

  const load = useCallback(() => {
    setFailed(false);
    setSessions(null);
    getUpcomingSessions(token)
      .then(setSessions)
      .catch(() => { setFailed(true); setSessions([]); });
  }, [token]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    onHeaderTitle?.(TITLES[activeTool] || 'Atelier');
  }, [activeTool, onHeaderTitle]);

  // Le retour du téléphone ramène à l'accueil de l'Atelier.
  useEffect(() => {
    const handleBack = () => onSelectTool(null);
    window.addEventListener('popstate', handleBack);
    return () => window.removeEventListener('popstate', handleBack);
  }, [onSelectTool]);

  useEffect(() => {
    if (!onLock) return undefined;
    onHeaderRight?.(
      <button type="button" onClick={onLock} aria-label="Verrouiller l’Atelier" className="atelier-lock">
        <Lock size={16} aria-hidden="true" />
      </button>
    );
    return () => onHeaderRight?.(null);
  }, [onLock, onHeaderRight]);

  const open = (tool) => {
    window.history.pushState({ ...window.history.state, atelier: true }, '');
    window.scrollTo(0, 0);
    onSelectTool(tool);
  };
  const close = () => (window.history.state?.atelier ? window.history.back() : onSelectTool(null));

  const film = sessions?.[index] || sessions?.[0] || null;
  const poster = posterUrl(film?.affiche);
  const thumbs = (historyData || []).filter((f) => f.affiche);

  if (activeTool === 'seance') return <SeanceStoryTool historyData={historyData} pendingFilm={film} onBack={close} />;
  if (activeTool === 'recap') return <RecapTool historyData={historyData} onBack={close} />;
  if (activeTool === 'topdown') return <YearlyRankingTool historyData={historyData} onBack={close} />;

  return (
    <main className="atelier">
      <section className="atelier-hero" aria-busy={sessions === null}>
        <div className="atelier-print">
          <div className="atelier-image">
            {poster
              ? <img src={poster} alt={`Affiche de ${film.titre}`} crossOrigin="anonymous" />
              : <span>{sessions === null ? 'Recherche de tes réservations…' : film ? 'Affiche indisponible' : 'Aucune séance à venir'}</span>}
          </div>
        </div>

        <div className="atelier-info">
          {film && (
            <>
              <h2>{film.titre}</h2>
              <p>{formatSession(film)}{film.cinema ? `, ${film.cinema}` : ''}</p>
              {sessions.length > 1 && (
                <select aria-label="Changer de séance" value={index} onChange={(e) => setIndex(Number(e.target.value))}>
                  {sessions.map((s, i) => <option key={s.messageId} value={i}>{s.titre} ({formatSession(s)})</option>)}
                </select>
              )}
            </>
          )}
          {failed && (
            <p role="alert">
              Impossible de lire tes réservations.{' '}
              <button type="button" className="atelier-link" onClick={load}>Réessayer</button>
            </p>
          )}
          <button type="button" className="atelier-primary" disabled={sessions === null} onClick={() => open('seance')}>
            {film || sessions === null ? 'Créer la story' : 'Choisir un film'}
          </button>
        </div>
      </section>

      <section className="atelier-others" aria-labelledby="atelier-others-title">
        <h2 id="atelier-others-title">Autres créations</h2>
        <ul>
          {OTHER_TOOLS.map((tool, i) => (
            <li key={tool.id}>
              <button type="button" onClick={() => open(tool.id)}>
                <span className="atelier-thumb">
                  {thumbs[i] && <img src={posterUrl(thumbs[i].affiche)} alt="" crossOrigin="anonymous" />}
                </span>
                <span className="atelier-label"><strong>{tool.name}</strong><small>{tool.detail}</small></span>
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

export default Studio;