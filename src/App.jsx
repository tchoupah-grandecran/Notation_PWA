import { useState, useEffect, useCallback, useRef } from 'react';
import { THEME_COLORS, THEME_TOKENS, getThemeAccent } from './constants';
import { useAuth } from './hooks/useAuth';
import { usePreferences } from './hooks/usePreferences';
import { useHistory } from './hooks/useHistory';
import PendingRatingToast from './components/PendingRatingToast';
import { Community } from './pages/Community';
import { syncActivity } from './communityApi';
import { OWNER_EMAIL } from './config';
import * as api from './api';
import { WelcomeScreen } from './components/WelcomeScreen';
import { Onboarding } from './components/Onboarding';
import { AppHeader } from './components/AppHeader';
import { FilmDetailModal } from './components/FilmDetailModal';
import { Dashboard } from './pages/Dashboard';
import { History } from './pages/History';
import { Profile } from './pages/Profile';
import { Studio } from './pages/Studio';
import Notation from './pages/Notation';
import { AtelierLight } from './studio/AtelierShell';
import { UI_LAYERS } from './uiLayers';
import { LoadingScreen } from './components/LoadingScreen';
import { prepareNextSplashFilm, clearSplashFilm } from './utils/splashFilm';
import { useBootSequence } from './hooks/useBootSequence';
import { PremiersPas, usePremiersPas } from './components/PremiersPas';

const unwrapFilmSource = (film) => {
  let source = film;
  while (source?.source && source.source !== source) source = source.source;
  return source;
};

/* ─── Grain overlay ───────────────────────────────────────────────── */
const PaperGrain = () => (
  <div
    className="fixed inset-0 pointer-events-none z-[9999] h-full w-full"
    style={{
      backgroundImage: 'var(--theme-grain-url)',
      opacity: 'var(--theme-grain-opacity)',
      mixBlendMode: 'multiply',
    }}
  />
);

/* ─── Default titles per tab ─────────────────────────────────────── */
const DEFAULT_TITLES = {
  home:      'Bilan',
  history:   'Journal',
  studio:    'Atelier',
  community: '',
  profile:   'Profil',
};

const FORCE_ONBOARDING = new URLSearchParams(window.location.search).has('onboarding');

/* ─── App ─────────────────────────────────────────────────────────── */
function App() {
  const [spreadsheetId, setSpreadsheetId] = useState('');
  const [spreadsheetIdInput, setSpreadsheetIdInput] = useState('');
  const [spreadsheetLinkError, setSpreadsheetLinkError] = useState('');
  const [activeTab,     setActiveTab]     = useState('history');
  const [friendInviteCode, setFriendInviteCode] = useState(() => new URLSearchParams(window.location.search).get('friend') || '');
  const [scrollY,       setScrollY]       = useState(0);
  const [selectedFilm,  setSelectedFilm]  = useState(null);
  const [displayCount,  setDisplayCount]  = useState(15);
  const [films,         setFilms]         = useState([]);
  const [nextFilm,      setNextFilm]      = useState(null);
  const [storyFilm, setStoryFilm] = useState(null);
  const [pendingCount,  setPendingCount]  = useState(0);
  const [showNotation,  setShowNotation]  = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [headerTitle, setHeaderTitle] = useState(DEFAULT_TITLES['home']);
  const [headerRight, setHeaderRight] = useState(null);
  const [studioTool, setStudioTool] = useState(null);

  const {
    userToken,
    accountSpreadsheetId,
    isNewAccount,
    login,
    logout: authLogout,
    refreshSession,
    isLoading: isAuthLoading,
    isAuthenticating,
    error: authError,
  } = useAuth();
  
  const didScanSessionRef = useRef(false);
  const [scanSettled, setScanSettled] = useState(false);
  const [prefsSettled, setPrefsSettled] = useState(false);
  const lateScanRef = useRef(false);

  useEffect(() => {
    const inviteUrl = new URL(window.location.href);
    if (!inviteUrl.searchParams.has('friend')) return;
    inviteUrl.searchParams.delete('friend');
    window.history.replaceState(window.history.state, '', `${inviteUrl.pathname}${inviteUrl.search}${inviteUrl.hash}`);
  }, []);

  useEffect(() => {
    if (userToken && friendInviteCode) setActiveTab('community');
  }, [userToken, friendInviteCode]);

useEffect(() => {
  if (!spreadsheetId) return;
  const seen = localStorage.getItem(`grandecran_onboarded_${spreadsheetId}`);
  if (FORCE_ONBOARDING || (isNewAccount && !seen)) setShowOnboarding(true);
}, [isNewAccount, spreadsheetId]);

  useEffect(() => {
    setSpreadsheetId(accountSpreadsheetId || '');
    if (accountSpreadsheetId) localStorage.setItem('grandecran_db_id', accountSpreadsheetId);
    else localStorage.removeItem('grandecran_db_id');
  }, [accountSpreadsheetId]);

  useEffect(() => {
    if (!userToken) { setUserEmail(''); return; }
    fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
      headers: { Authorization: `Bearer ${userToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setUserEmail((d?.emailAddress || '').toLowerCase()))
      .catch(() => {});
  }, [userToken]);

  const handleScan = useCallback(async (token = userToken, { silent = false } = {}) => {
    if (!token) return false;
    let activeToken = token;
    setIsScanning(true);
    setScanError('');

    try {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const found = (await api.getFilmsANoter(activeToken, spreadsheetId)) || [];
const toRate = found.filter(api.isSessionOver);
const upcoming = found.find((film) => !api.isSessionOver(film));
setFilms(toRate);
setNextFilm(toRate[0] || null);
setPendingCount(toRate.length);
setStoryFilm(upcoming || toRate[0] || null);
if (!silent) setShowNotation(toRate.length > 0 && !lateScanRef.current);
return true;
        } catch (err) {
          console.error('Erreur scan:', err);
          if (err.status !== 401) {
            setScanError(err.status === 403
              ? 'Google a refusé l’accès aux séances. Vérifie les autorisations Gmail et Sheets.'
              : 'La recherche des séances a échoué. Vérifie ta connexion puis réessaie.');
            return false;
          }

          if (attempt === 0) {
            const renewedToken = await refreshSession({ force: true });
            if (renewedToken) {
              activeToken = renewedToken;
              continue;
            }
          }

          authLogout();
          return false;
        }
      }
      return false;
    } finally {
      setIsScanning(false);
    }
  }, [userToken, spreadsheetId, authLogout, refreshSession]);

  useEffect(() => {
  const onReturn = () => {
    if (document.visibilityState !== 'visible') return;
    if (!userToken || !spreadsheetId || showNotation || isScanning) return;
    void handleScan(userToken, { silent: true });
  };
  document.addEventListener('visibilitychange', onReturn);
  return () => document.removeEventListener('visibilitychange', onReturn);
}, [userToken, spreadsheetId, showNotation, isScanning, handleScan]);

useEffect(() => {
  if (!userToken) {
    didScanSessionRef.current = false;
    setScanSettled(false);
    setPrefsSettled(false);
    return;
  }
  if (spreadsheetId && !didScanSessionRef.current) {
    didScanSessionRef.current = true;
    handleScan(userToken).finally(() => {
      lateScanRef.current = false;
      setScanSettled(true);
    });
  }
}, [userToken, spreadsheetId, handleScan]);

  const isOwner = userEmail !== '' && userEmail === OWNER_EMAIL.toLowerCase();
  const safeTab = activeTab === 'studio' && !isOwner ? 'home' : activeTab;
  const isStudioActive = safeTab === 'studio';

  const lastTabRef = useRef('history');

useEffect(() => { if (activeTab !== 'studio') lastTabRef.current = activeTab; }, [activeTab]);

  const prefs    = usePreferences(userToken, spreadsheetId);
  const themeKey = prefs.isDark ? 'dark' : 'light';
  const theme    = THEME_COLORS[themeKey];
  const tokens   = THEME_TOKENS(themeKey, prefs.accentPalette, prefs.prideAccentEnabled);
  const appBackground = tokens['--theme-bg'];

  const studioDarkTokens  = THEME_TOKENS('dark', prefs.accentPalette, prefs.prideAccentEnabled);
  const activeTokens      = isStudioActive ? studioDarkTokens : tokens;
  const activeBackground  = isStudioActive ? studioDarkTokens['--theme-bg'] : appBackground;
  const activeTextColor   = isStudioActive ? THEME_COLORS.dark.text : theme.text;
  const activeIsDark      = isStudioActive ? true : prefs.isDark;
  const activeAccentColor = getThemeAccent(isStudioActive ? 'dark' : themeKey, prefs.accentPalette);

  useEffect(() => {
    document.documentElement.style.setProperty('--theme-bg', activeBackground);
  }, [activeBackground]);

  const {
    historyData,
    setHistoryData,
    historyStatus,
    historyError,
    isLoadingHistory,
    loadHistory,
    invalidate,
  } = useHistory(userToken, spreadsheetId);

  const premiersPas = usePremiersPas(spreadsheetId);

useEffect(() => {
  if (activeTab === 'home' && premiersPas.data && !premiersPas.data.bilan) {
    premiersPas.save({ ...premiersPas.data, bilan: true });
  }
}, [activeTab, premiersPas.data, premiersPas.save]);

const [openPricing, setOpenPricing] = useState(false);

const finishOnboarding = (choices) => {
  const changes = {};
  if (choices?.name && choices.name !== prefs.userName) {
    prefs.updateUserName(choices.name);
    changes.userName = choices.name;
  }
  if (choices?.scale && choices.scale !== Number(prefs.ratingScale)) {
    prefs.updateRatingScale(choices.scale);
    changes.ratingScale = choices.scale;
  }
  if (Object.keys(changes).length) prefs.triggerCloudSave(changes).catch(console.error);

  const key = `grandecran_onboarded_${spreadsheetId}`;
  const url = new URL(window.location.href);
  // Revoir depuis le Profil ne remet pas la carte à zéro
  if (!localStorage.getItem(key) || url.searchParams.has('onboarding')) premiersPas.start();
  localStorage.setItem(key, '1');
  url.searchParams.delete('onboarding');
  window.history.replaceState(window.history.state, '', url);
  setShowOnboarding(false);
  if (activeTab !== 'community') setActiveTab('history');
};

useEffect(() => {
  if (!userToken || !spreadsheetId) return;
  prefs.syncFromCloud()
    .catch(() => {})
    .finally(() => setPrefsSettled(true));
}, [userToken, spreadsheetId]);

const { isBooting, isLeaving } = useBootSequence({
  isAuthLoading,
  userToken,
  hasJournal: Boolean(spreadsheetId || accountSpreadsheetId),
  scanSettled,
  ready: scanSettled && prefsSettled && (historyStatus === 'success' || historyStatus === 'error'),
  lateScanRef,
});

useEffect(() => {
  if (!isAuthLoading && !userToken) clearSplashFilm();
  else if (prefsSettled && historyStatus === 'success') {
    prepareNextSplashFilm(historyData, prefs.ratingScale);
  }
}, [isAuthLoading, userToken, prefsSettled, historyStatus, historyData, prefs.ratingScale]);

  useEffect(() => { if (userToken && spreadsheetId && historyData.length === 0) loadHistory(); }, [userToken, spreadsheetId]);

  useEffect(() => {
    if (!userToken || historyData.length === 0) return;
    void syncActivity(historyData, prefs.ratingScale).catch(() => {});
  }, [userToken, historyData, prefs.ratingScale]);

  const handleSyncData = useCallback(async () => {
    const results = await Promise.all([
      handleScan(),
      loadHistory(),
      prefs.syncFromCloud(),
    ]);
    return results[0] !== false && results[1] !== false;
  }, [handleScan, loadHistory, prefs.syncFromCloud]);

  /* ─── Reset on tab change ─────────────────────────────────────────── */
  useEffect(() => {
    setStudioTool(null);
    const activeEl = document.activeElement;
    const isInputFocused = activeEl && (
      activeEl.tagName === 'INPUT' ||
      activeEl.tagName === 'TEXTAREA' ||
      activeEl.isContentEditable
    );
    if (!isInputFocused) {
      window.scrollTo(0, 0);
    }
    setScrollY(0);
    setHeaderTitle(DEFAULT_TITLES[activeTab] || '');
  }, [activeTab]);

  /* ─── Scroll handler ─────────────────────────────────────────────── */
  useEffect(() => {
    let lastDocHeight = document.documentElement.scrollHeight;

    const handleScroll = () => {
      const currentDocHeight = document.documentElement.scrollHeight;
      if (currentDocHeight !== lastDocHeight) {
        lastDocHeight = currentDocHeight;
        return;
      }
      const y = window.scrollY;
      setScrollY(y);
      if (
        activeTab === 'history' &&
        window.innerHeight + y >= document.documentElement.scrollHeight - 150
      ) {
        setDisplayCount(prev => prev + 15);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [activeTab]);

  /* Stable callbacks */
  const handleSetHeaderRight = useCallback((el) => setHeaderRight(el), []);
  const handleSetHeaderTitle = useCallback((t)  => setHeaderTitle(t),  []);

    const handleTabChange = useCallback((id) => {
    if (id === activeTab) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setActiveTab(id);
    setHeaderRight(null);
  }, [activeTab]);

  const consumeFriendInvite = useCallback(() => setFriendInviteCode(''), []);
  const handleTmdbResolved = useCallback((film, match) => {
    setHistoryData((current) => current.map((item) => item.sheetRow === film.sheetRow
      ? {
          ...item,
          // Une affiche ajoutée à la main reste prioritaire sur celle de TMDB
          affiche: api.isCustomPoster(item.affiche) ? item.affiche : match.affiche || item.affiche,
          tmdbId: match.tmdbId || item.tmdbId,
        }
      : item));
  }, []);

  const handleLogout = () => {
    authLogout(); setFilms([]); setNextFilm(null); setPendingCount(0); invalidate(); setStoryFilm(null);
  };

  const handleEditSpreadsheet = (newId) => {
    if (newId && newId !== spreadsheetId) {
      fetch('/api/auth/spreadsheet', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XmlHttpRequest' },
        body: JSON.stringify({ spreadsheetId: newId }),
      }).then(async (response) => {
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error || 'Impossible de synchroniser cet ID.');
        setSpreadsheetId(payload.spreadsheet_id);
        localStorage.setItem('grandecran_db_id', payload.spreadsheet_id);
        window.location.reload();
      }).catch((error) => window.alert(error.message));
    }
  };

  const handleAttachSpreadsheet = async (event) => {
    event.preventDefault();
    setSpreadsheetLinkError('');
    try {
      const response = await fetch('/api/auth/spreadsheet', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XmlHttpRequest' },
        body: JSON.stringify({ spreadsheetId: spreadsheetIdInput }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Impossible de synchroniser cet ID.');
      localStorage.setItem('grandecran_db_id', payload.spreadsheet_id);
      setSpreadsheetId(payload.spreadsheet_id);
    } catch (error) {
      setSpreadsheetLinkError(error.message || 'Impossible de synchroniser cet ID.');
    }
  };

const renderPage = () => {

  if (!userToken) return <WelcomeScreen login={login} isAuthenticating={isAuthenticating} error={authError} />;
  if (!spreadsheetId) return (
    <div className="min-h-dvh flex flex-col items-center justify-center gap-4 px-6 text-center" style={{ background: THEME_COLORS.dark.bg, color: THEME_COLORS.dark.text }}>
      <p className="text-xs uppercase tracking-[0.24em] opacity-60">Aucun journal n’est associé à ce compte</p>
      <p className="max-w-sm text-sm opacity-70">Colle l’ID de ton Google Sheets existant pour le rattacher à ton profil et le retrouver sur tes appareils.</p>
      <form onSubmit={handleAttachSpreadsheet} className="flex w-full max-w-sm flex-col gap-3">
        <input
          value={spreadsheetIdInput}
          onChange={(event) => setSpreadsheetIdInput(event.target.value)}
          placeholder="ID du Google Sheets"
          aria-label="ID du Google Sheets"
          className="w-full rounded-xl border border-white/20 bg-white/5 px-4 py-3 text-sm outline-none"
        />
        {spreadsheetLinkError && <p role="alert" className="text-sm text-red-300">{spreadsheetLinkError}</p>}
        <button type="submit" disabled={!spreadsheetIdInput.trim()} className="rounded-full bg-white px-5 py-3 text-sm font-semibold text-black disabled:opacity-50">Associer mon journal existant</button>
      </form>
      <button type="button" onClick={handleLogout} className="mt-2 text-sm opacity-60">Se déconnecter</button>
    </div>
  );

  return (
    <div
      className={`min-h-dvh font-outfit transition-colors duration-700${isStudioActive ? ' dark' : ''}`}
      data-theme={isStudioActive ? 'dark' : themeKey}
      style={{ background: 'var(--theme-bg)', color: activeTextColor, ...activeTokens }}
    >
      {!isStudioActive && <PaperGrain />}
      {showOnboarding && (
        <Onboarding
  userName={prefs.userName}
  ratingScale={prefs.ratingScale}
  canChangeScale={historyStatus === 'success' && historyData.length === 0}
  onDone={finishOnboarding}
/>
      )}

      <div
        id="main-scroll-container"
        className="min-h-dvh overflow-x-hidden scrollbar-hide"
        style={{ zIndex: 10, visibility: showNotation && films.length > 0 ? 'hidden' : 'visible' }}
      >
        <div style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}></div>
        {activeTab === 'home' && !showNotation && (
          <Dashboard
            historyData={historyData}
            pricing={prefs.pricing}
            userName={prefs.userName}
            ratingScale={prefs.ratingScale}
            historyStatus={historyStatus}
            historyError={historyError}
            isLoadingHistory={isLoadingHistory}
            onRetryHistory={loadHistory}
            isScanning={isScanning}
            scanError={scanError}
            onRetryScan={() => handleScan()}
            setSelectedFilm={setSelectedFilm}
            scrollY={scrollY}
            onHeaderRight={handleSetHeaderRight}
          />
        )}
        {activeTab === 'history' && (
          <History
            historyData={historyData}
            ratingScale={prefs.ratingScale}
            token={userToken}
            spreadsheetId={spreadsheetId}
            onPosterSaved={(film, affiche) => setHistoryData((current) => api.applyCustomPosters(current.map((item) => item.sheetRow === film.sheetRow ? { ...item, affiche } : item)))}
            onTmdbResolved={handleTmdbResolved}
            historyStatus={historyStatus}
            historyError={historyError}
            isLoadingHistory={isLoadingHistory}
            onRetryHistory={loadHistory}
            isScanning={isScanning}
            scanError={scanError}
            onRetryScan={() => handleScan()}
            setSelectedFilm={setSelectedFilm}
            displayCount={displayCount}
            scrollY={scrollY}
            onHeaderTitle={handleSetHeaderTitle}
            onHeaderRight={handleSetHeaderRight}
            topSlot={historyStatus === 'success' && premiersPas.data ? (
  <PremiersPas
    data={premiersPas.data}
    hasFilm={historyData.length > 0}
    hasPricing={Boolean(premiersPas.data?.tarifs)}
    onPricing={() => { setOpenPricing(true); handleTabChange('profile'); }}
    onRate={() => films.length ? setShowNotation(true) : window.open('https://mail.google.com', '_blank', 'noopener')}
    onBilan={() => handleTabChange('home')}
    onToggle={() => premiersPas.save({ ...premiersPas.data, folded: !premiersPas.data.folded })}
  />
) : null}
          />
        )}
        {activeTab === 'profile' && (
          <Profile
            userEmail={userEmail}
            userToken={userToken}
            spreadsheetId={spreadsheetId}
            onSessionAdded={() => {
              invalidate();
              void loadHistory();
            }}
            handleScan={handleScan}
            onSyncData={handleSyncData}
            scrollY={scrollY}
            onHeaderRight={handleSetHeaderRight}
            onLogout={handleLogout}
            onEditSpreadsheet={handleEditSpreadsheet}
            userName={prefs.userName}
            updateUserName={prefs.updateUserName}
            userAvatar={prefs.userAvatar}
            updateAvatar={prefs.updateAvatar}
            themeMode={prefs.themeMode}
            toggleDarkMode={prefs.toggleDarkMode}
            accentPalette={prefs.accentPalette}
            updateAccentPalette={prefs.updateAccentPalette}
            prideAccentEnabled={prefs.prideAccentEnabled}
            updatePrideAccentEnabled={prefs.updatePrideAccentEnabled}
            ratingScale={prefs.ratingScale}
            updateRatingScale={prefs.updateRatingScale}
            setHistoryData={setHistoryData}
            pricing={prefs.pricing}
            updatePricing={prefs.updatePricing}
            triggerCloudSave={prefs.triggerCloudSave}
            openPricing={openPricing}
onPricingSeen={() => {
  setOpenPricing(false);
  if (premiersPas.data && !premiersPas.data.tarifs) premiersPas.save({ ...premiersPas.data, tarifs: true });
}}
onShowOnboarding={() => setShowOnboarding(true)}
          />
        )}
        {activeTab === 'community' && (
          <Community
            onHeaderTitle={setHeaderTitle}
            userName={prefs.userName}
            userAvatar={prefs.userAvatar}
            historyData={historyData}
            ratingScale={prefs.ratingScale}
            inviteCode={friendInviteCode}
            onInviteConsumed={consumeFriendInvite}
            onHeaderRight={handleSetHeaderRight}
            setSelectedFilm={setSelectedFilm}
          />
        )}
        {isStudioActive && (
          <Studio
            historyData={historyData}
            ratingScale={prefs.ratingScale}
            pendingFilm={storyFilm}
            activeTool={studioTool}
            onSelectTool={setStudioTool}
            onExit={() => handleTabChange(lastTabRef.current)}
          />
        )}
      </div>

      {!showNotation && !isStudioActive && (
        <div
          className={`relative${isStudioActive ? ' dark' : ''}`}
          data-theme={isStudioActive ? 'dark' : themeKey}
          style={{ zIndex: UI_LAYERS.appHeader, ...(isStudioActive ? { ...studioDarkTokens, color: THEME_COLORS.dark.text } : {}) }}
        >
          <AppHeader
            activeTab={safeTab}
            isOwner={isOwner}
            setActiveTab={handleTabChange}
            scrollY={scrollY}
            headerTitle={headerTitle}
            headerRight={headerRight}
            hideTopBar={false}
            isDark={activeIsDark}
            accentColor={activeAccentColor}
          />
        </div>
      )}
<AtelierLight active={isStudioActive} />

      {selectedFilm && (
        <FilmDetailModal
          film={unwrapFilmSource(selectedFilm)}
          onClose={() => setSelectedFilm(null)}
          ratingScale={prefs.ratingScale}
          isDark={activeIsDark}
          token={userToken}
          spreadsheetId={spreadsheetId}
          onFilmUpdated={(updatedFilm) => {
            setSelectedFilm(updatedFilm);
            setHistoryData((current) => current.map((item) => item.sheetRow === updatedFilm.sheetRow
              ? { ...item, affiche: updatedFilm.affiche, tmdbId: updatedFilm.tmdbId }
              : item));
          }}
        />
      )}

      {showNotation && films.length > 0 && (
        <Notation
          films={films}
          token={userToken}
          spreadsheetId={spreadsheetId}
          ratingScale={prefs.ratingScale}
          onSaved={async (savedFilm) => {
            invalidate();
            void loadHistory();
            const remaining = films.filter((candidate) => {
              if (savedFilm?.messageId && candidate.messageId) return candidate.messageId !== savedFilm.messageId;
              if (savedFilm?.fingerprint && candidate.fingerprint) return candidate.fingerprint !== savedFilm.fingerprint;
              return !(candidate.titre === savedFilm?.titre && candidate.date === savedFilm?.date && candidate.heure === savedFilm?.heure);
            });
            setFilms(remaining);
            setNextFilm(remaining[0] || null);
            setPendingCount(remaining.length);
            if (remaining.length === 0) {
              setShowNotation(false);
              await handleScan(userToken);
            }
          }}
          onSkip={() => setShowNotation(false)}
        />
      )}

      {!showNotation && !isStudioActive && pendingCount > 0 && nextFilm && (
  <PendingRatingToast
    film={nextFilm}
    count={pendingCount}
    onOpen={() => setShowNotation(true)}
  />
)}
    </div>
  );
    };

  return (
    <>
      {(!isBooting || isLeaving) && renderPage()}
      {isBooting && <LoadingScreen isLeaving={isLeaving} hasPending={showNotation} />}
    </>
  );
}

export default App;