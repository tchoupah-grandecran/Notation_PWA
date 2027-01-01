import { useEffect, useState } from 'react';
import AtelierShell from '../studio/AtelierShell';
import SeanceStoryTool from '../studio/seance/SeanceStoryTool';
import RecapTool from '../studio/monthly/MonthlyRecapTool';
import YearlyRankingTool from '../studio/topdown/YearlyRankingTool';
import ReviewsHub from '../studio/reviews/ReviewsHub';
import '../Studio.css';
import '../StudioHome.css';

const TITLES = {
  seance: 'Story Séance',
  reviews: 'Review Film',
  recap: 'Récap du mois',
  topdown: 'TOP / DOWN',
};

// Un nouvel outil = une ligne ici + son rendu plus bas.
const OTHER_TOOLS = [
  { id: 'reviews', name: 'Review Film', detail: 'Ton avis et ta note en post' },
  { id: 'recap', name: 'Récap du mois', detail: 'Tes séances et tes temps forts' },
  { id: 'topdown', name: 'TOP / DOWN annuel', detail: 'Tes meilleurs et tes pires films' },
];

const posterUrl = (url) => {
  if (!url) return null;
  const base = import.meta.env.DEV ? '/tmdb-proxy' : '/api/proxy-image';
  return `${base}?url=${encodeURIComponent(url)}`;
};

// Dates au format des e-mails : JJ/MM/AAAA et HH:MM.
const sessionTime = (film) => {
  const [day, month, year] = String(film.date || '').split('/').map(Number);
  const [hours, minutes] = String(film.heure || '').split(/[:h]/).map(Number);
  return new Date(year, month - 1, day, hours || 0, minutes || 0).getTime();
};

const filmKey = (film) => film.messageId || film.fingerprint || `${film.titre}-${film.date}-${film.heure}`;

export function Studio({ pendingFilm, pendingFilms, isScanning, activeTool, onSelectTool, onExit, historyData, ratingScale = 5 }) {
  const [selectedKey, setSelectedKey] = useState(null);

  // Même liste que la notation. Par défaut : la prochaine séance, sinon la plus récente.
  const sessions = pendingFilms?.length ? pendingFilms : pendingFilm ? [pendingFilm] : [];
  const film = sessions.find((s) => filmKey(s) === selectedKey)
    || sessions.find((s) => sessionTime(s) >= Date.now())
    || sessions[sessions.length - 1]
    || null;
  const poster = posterUrl(film?.affiche);
  const thumbs = (historyData || []).filter((f) => f.affiche);

  // Le retour du téléphone ramène à l'accueil de l'Atelier.
  useEffect(() => {
    const handleBack = () => onSelectTool(null);
    window.addEventListener('popstate', handleBack);
    return () => window.removeEventListener('popstate', handleBack);
  }, [onSelectTool]);

  const open = (tool) => {
    window.history.pushState({ ...window.history.state, atelier: true }, '');
    window.scrollTo(0, 0);
    onSelectTool(tool);
  };
  const close = () => (window.history.state?.atelier ? window.history.back() : onSelectTool(null));

  // Sortie directe vers l'onglet précédent, quel que soit l'écran.
  const exit = () => {
    if (window.history.state?.atelier) window.history.back();
    onExit();
  };

  const searching = isScanning && !film;

  let content;
  if (activeTool === 'seance') {
    content = <div className="lab-pad"><SeanceStoryTool key={film ? filmKey(film) : 'libre'} historyData={historyData} pendingFilm={film} /></div>;
  } else if (activeTool === 'reviews') {
    content = <div className="lab-pad"><ReviewsHub historyData={historyData} ratingScale={ratingScale} pendingFilm={film} /></div>;
  } else if (activeTool === 'recap') {
    content = <div className="lab-pad"><RecapTool historyData={historyData} ratingScale={ratingScale} /></div>;
  } else if (activeTool === 'topdown') {
    content = <YearlyRankingTool historyData={historyData} ratingScale={ratingScale} />;
  } else {
    content = (
      <main className="atelier">
        <section className="atelier-hero" aria-busy={searching}>
          <div className="atelier-easel">
            <div className="atelier-print">
              {poster
                ? <img key={poster} src={poster} alt={`Affiche de ${film.titre}`} crossOrigin="anonymous" />
                : <span>{searching ? 'Recherche de tes réservations…' : film ? 'Affiche indisponible' : 'Le margeur est libre'}</span>}
            </div>
          </div>

          {film && (
            <div className="atelier-caption">
              <h2>{film.titre}</h2>
              <p>{[film.date, film.heure, film.salle].filter(Boolean).join(', ')}</p>
              {sessions.length > 1 && (
                <select aria-label="Changer de séance" value={filmKey(film)} onChange={(e) => setSelectedKey(e.target.value)}>
                  {sessions.map((s) => <option key={filmKey(s)} value={filmKey(s)}>{s.titre} ({s.date})</option>)}
                </select>
              )}
            </div>
          )}

          <button type="button" className="atelier-primary" disabled={searching} onClick={() => open('seance')}>
            {film || searching ? 'Créer la story' : 'Choisir un film'}
          </button>
        </section>

        <section className="atelier-others" aria-labelledby="atelier-others-title">
          <h2 id="atelier-others-title">Sur la planche contact</h2>
          <ul className="atelier-strip">
            {OTHER_TOOLS.map((tool, i) => (
              <li key={tool.id}>
                <button type="button" onClick={() => open(tool.id)}>
                  <span className="atelier-frame" aria-hidden="true">
                    {thumbs.slice(i * 3, i * 3 + 3).map((f, n) => (
                      <img key={n} src={posterUrl(f.affiche)} alt="" crossOrigin="anonymous" />
                    ))}
                  </span>
                  <strong>{tool.name}</strong>
                  <small>{tool.detail}</small>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </main>
    );
  }

  return (
    <AtelierShell title={TITLES[activeTool] || 'Atelier'} onBack={activeTool ? close : null} onExit={exit}>
      {content}
    </AtelierShell>
  );
}

export default Studio;