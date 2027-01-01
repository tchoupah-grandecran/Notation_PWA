import { useState, useEffect, useCallback, useRef } from 'react';
import { ACCENT_PALETTES, AVATAR_PRESETS } from '../constants';
import { Avatar3D } from '../components/Avatar3D';
import { ManualSessionModal } from '../components/ManualSessionModal';
import { ModalShell } from '../components/ModalShell';
import { convertHistoryRatingScaleInSheet } from '../api';
import { 
  RefreshCw, ChevronRight, ChevronDown, LogOut, Save, Check,
  Database, Edit2, Sun, Moon, Sparkles, CreditCard, Ticket, X, Plus 
} from 'lucide-react';

const getCurrentTariffStartDate = (pricing, type) => {
  const amountKey = type === 'ticket' ? 'ticketPrice' : 'monthlySub';
  const currentAmount = Number(String(pricing?.[amountKey] ?? '').replace(',', '.'));
  if (!Number.isFinite(currentAmount) || currentAmount <= 0) return '';
  const events = [];

  (Array.isArray(pricing?.priceHistory) ? pricing.priceHistory : []).forEach((entry) => {
    if (entry.type === type && entry.effectiveFrom) {
      const amount = Number(String(entry.amount ?? '').replace(',', '.'));
      if (Number.isFinite(amount)) events.push({ date: entry.effectiveFrom, amount });
      return;
    }
    if (/^\d{4}-\d{2}$/.test(String(entry.period || ''))) {
      const raw = type === 'ticket' ? entry.ticketPrice : entry.monthlySub;
      const amount = Number(String(raw ?? '').replace(',', '.'));
      if (Number.isFinite(amount)) events.push({ date: `${entry.period}-01`, amount });
    }
  });

  Object.entries(pricing || {}).forEach(([year, values]) => {
    if (!/^\d{4}$/.test(year) || !values || typeof values !== 'object') return;
    const raw = type === 'ticket'
      ? (values.ticketPrice ?? values.ticket)
      : (values.monthlySub ?? values.sub);
    const amount = Number(String(raw ?? '').replace(',', '.'));
    if (Number.isFinite(amount)) events.push({ date: `${year}-01-01`, amount });
  });

  const matchingEvents = events
    .filter((event) => Math.abs(event.amount - currentAmount) < 0.001)
    .sort((a, b) => a.date.localeCompare(b.date));
  return matchingEvents.at(-1)?.date || '';
};

const ProfileRow = ({ icon: Icon, label, sublabel, children, onClick, ariaLabel, disabled = false, compact = false }) => {
  const content = (
    <>
      <div className={`flex min-w-0 items-center ${compact ? 'gap-3' : 'gap-4'}`}>
        {Icon && <Icon size={compact ? 18 : 20} className="flex-shrink-0 opacity-40" />}
        <div className="flex min-w-0 flex-col text-left">
          <span className={`font-outfit font-bold text-[var(--theme-text)] ${compact ? 'text-[13px]' : 'text-[14px]'}`}>{label}</span>
          {sublabel && <span className={`truncate font-outfit leading-tight opacity-40 ${compact ? 'text-[10px]' : 'text-[11px]'}`}>{sublabel}</span>}
        </div>
      </div>
      <div className={`${compact ? 'ml-2' : 'ml-4'} flex-shrink-0`}>{children}</div>
    </>
  );
  const className = `flex w-full items-center justify-between text-left transition-colors ${compact ? 'min-h-[82px] px-4 py-2' : 'min-h-[56px] px-5 py-3'} ${onClick ? 'active:bg-[var(--theme-text)]/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-accent)] disabled:opacity-50' : ''}`;
  return onClick ? (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={ariaLabel} className={className}>{content}</button>
  ) : (
    <div className={className}>{content}</div>
  );
};

export function Profile({
  handleScan, onSyncData, userToken, onSessionAdded, userName, userEmail, userAvatar, themeMode, toggleDarkMode,
  accentPalette, updateAccentPalette, prideAccentEnabled, updatePrideAccentEnabled,
  ratingScale, pricing, spreadsheetId, updateUserName, updateAvatar,
  updateRatingScale, updatePricing, triggerCloudSave, onEditSpreadsheet, onLogout,
  setHistoryData,
  onHeaderRight, // Récupéré depuis App.jsx
  openPricing, onPricingSeen, onShowOnboarding,
}) {
  const [saveStatus, setSaveStatus] = useState('idle');
  const [isDirty, setIsDirty] = useState(false);
  const [showSheetModal, setShowSheetModal] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [showManualSession, setShowManualSession] = useState(false);
  const [tempSheetId, setTempSheetId] = useState(spreadsheetId);
  const [syncStatus, setSyncStatus] = useState('idle');
  const [priceEffectiveDates, setPriceEffectiveDates] = useState(() => {
    return {
      ticket: getCurrentTariffStartDate(pricing, 'ticket'),
      subscription: getCurrentTariffStartDate(pricing, 'subscription'),
    };
  });
  const priceDateTouchedRef = useRef({ ticket: false, subscription: false });
  const saveStatusTimer = useRef(null);
  const savedRatingScaleRef = useRef(ratingScale);
  const sheetDialogRef = useRef(null);
  const avatarDialogRef = useRef(null);
  const sheetInputRef = useRef(null);
  const avatarOptionRef = useRef(null);
  const sheetTriggerRef = useRef(null);
  const pricingSectionRef = useRef(null);

  // Ouverture directe des tarifs depuis la carte « Premiers pas »
  useEffect(() => {
    if (!openPricing) return undefined;
    const frame = requestAnimationFrame(() => {
      if (!pricingSectionRef.current) return;
      pricingSectionRef.current.open = true;
      pricingSectionRef.current.scrollIntoView({ block: 'center' });
    });
    return () => cancelAnimationFrame(frame);
  }, [openPricing]);

  useEffect(() => {
    setPriceEffectiveDates((current) => ({
      ticket: priceDateTouchedRef.current.ticket ? current.ticket : getCurrentTariffStartDate(pricing, 'ticket'),
      subscription: priceDateTouchedRef.current.subscription ? current.subscription : getCurrentTariffStartDate(pricing, 'subscription'),
    }));
  }, [pricing]);

  useEffect(() => {
    if (!isDirty) savedRatingScaleRef.current = ratingScale;
  }, [ratingScale, isDirty]);

  const handleChange = (updateFn, ...args) => {
    updateFn(...args);
    setIsDirty(true);
  };

  const handleSave = useCallback(async () => {
    if (saveStatus === 'saving') return;
    clearTimeout(saveStatusTimer.current);
    setSaveStatus('saving');
    const previousRatingScale = savedRatingScaleRef.current;
    const ratingScaleChanged = Number(previousRatingScale) !== Number(ratingScale);
    let convertedHistory = null;
    let migrationCompleted = false;
    try {
      if (ratingScaleChanged) {
        convertedHistory = await convertHistoryRatingScaleInSheet(userToken, spreadsheetId, previousRatingScale, ratingScale);
        migrationCompleted = true;
      }
      const saved = await triggerCloudSave();
      if (saved === false) throw new Error('La sauvegarde n’a pas pu démarrer.');
      if (ratingScaleChanged) {
        if (convertedHistory) setHistoryData(convertedHistory);
        savedRatingScaleRef.current = ratingScale;
      }
      setSaveStatus('success');
      setIsDirty(false);
      saveStatusTimer.current = setTimeout(() => setSaveStatus('idle'), 1800);
    } catch (error) {
      if (ratingScaleChanged && migrationCompleted) {
        try {
          const restoredHistory = await convertHistoryRatingScaleInSheet(userToken, spreadsheetId, ratingScale, previousRatingScale);
          if (restoredHistory) setHistoryData(restoredHistory);
          updateRatingScale(previousRatingScale);
          savedRatingScaleRef.current = previousRatingScale;
        } catch (rollbackError) {
          console.error('Impossible de rétablir les anciennes notes après un échec de sauvegarde.', rollbackError);
          if (convertedHistory) setHistoryData(convertedHistory);
          savedRatingScaleRef.current = ratingScale;
        }
      } else if (ratingScaleChanged) {
        updateRatingScale(previousRatingScale);
        savedRatingScaleRef.current = previousRatingScale;
      }
      console.error('Erreur lors de la sauvegarde des préférences :', error);
      setSaveStatus('error');
      saveStatusTimer.current = setTimeout(() => setSaveStatus('idle'), 4000);
    }
  }, [saveStatus, triggerCloudSave, ratingScale, userToken, spreadsheetId, setHistoryData, updateRatingScale]);

  const handlePriceChange = (key, value) => {
    const dataValue = value.replace(',', '.');
    if (/^\d*[.,]?\d{0,2}$/.test(value.replace('.', ',')) || value === '') {
      const type = key === 'ticketPrice' ? 'ticket' : 'subscription';
      priceDateTouchedRef.current[type] = true;
      handleChange(
        updatePricing,
        { ...pricing, [key]: dataValue },
        { type, amount: dataValue, effectiveFrom: priceEffectiveDates[type] }
      );
    }
  };

  const handlePriceEffectiveDateChange = (type, value) => {
    const previousEffectiveFrom = priceEffectiveDates[type];
    priceDateTouchedRef.current[type] = true;
    setPriceEffectiveDates((dates) => ({ ...dates, [type]: value }));
    const key = type === 'ticket' ? 'ticketPrice' : 'monthlySub';
    if (pricing?.[key] !== '' && pricing?.[key] !== undefined) {
      handleChange(updatePricing, { ...pricing }, {
        type,
        amount: pricing[key],
        effectiveFrom: value,
        previousEffectiveFrom,
      });
    }
  };

  const handleForceSync = async () => {
    if (syncStatus === 'syncing') return;
    setSyncStatus('syncing');
    try {
      const synced = onSyncData ? await onSyncData() : await handleScan();
      setSyncStatus(synced === false ? 'error' : 'success');
    } catch (err) {
      console.error('Erreur lors de la synchro forcée:', err);
      setSyncStatus('error');
    }
  };

  useEffect(() => () => clearTimeout(saveStatusTimer.current), []);

  useEffect(() => {
    if (!showSheetModal && !showAvatarModal) return undefined;
    sheetTriggerRef.current = document.activeElement;
    const activeDialog = showSheetModal ? sheetDialogRef.current : avatarDialogRef.current;
    const focusFrame = requestAnimationFrame(() => {
      (showSheetModal ? sheetInputRef.current : avatarOptionRef.current)?.focus();
    });
    const handleDialogKeys = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setShowSheetModal(false);
        setShowAvatarModal(false);
        return;
      }
      if (event.key !== 'Tab') return;

      const focusable = activeDialog?.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleDialogKeys);
    return () => {
      cancelAnimationFrame(focusFrame);
      document.removeEventListener('keydown', handleDialogKeys);
      sheetTriggerRef.current?.focus?.();
    };
  }, [showSheetModal, showAvatarModal]);

  /* ─── TÉLÉPORTATION DU BOUTON DANS LE HEADER GÉNÉRAL ──────────────── */
  useEffect(() => {
    if (!onHeaderRight) return;

    // Si l'user a modifié quelque chose OU qu'une sauvegarde est en cours/succès
    if (isDirty || saveStatus !== 'idle') {
      onHeaderRight(
        <button
          type="button"
          onClick={handleSave}
          disabled={saveStatus === 'saving'}
          aria-busy={saveStatus === 'saving'}
          className="flex min-h-11 items-center gap-2 rounded-full border-2 border-transparent px-4 font-outfit text-[10px] font-black uppercase tracking-widest transition-all duration-300 shadow-md active:scale-95 disabled:opacity-70"
          style={{
            background: 'linear-gradient(var(--theme-action-bg), var(--theme-action-bg)) padding-box, var(--theme-accent-gradient) border-box',
            color: 'var(--theme-action-ink)',
          }}
        >
          {saveStatus === 'saving' ? <RefreshCw size={12} className="animate-spin" /> : 
           saveStatus === 'success' ? <Check size={14} /> :
           saveStatus === 'error' ? <X size={14} /> : <Save size={12} />}
          <span>{saveStatus === 'success' ? 'Enregistré' : saveStatus === 'error' ? 'Réessayer' : 'Appliquer'}</span>
        </button>
      );
    } else {
      // On vide le slot si tout est propre
      onHeaderRight(null);
    }

    // Nettoyage lorsque l'utilisateur quitte l'onglet Profil
    return () => onHeaderRight(null);
  }, [handleSave, isDirty, saveStatus, onHeaderRight]);

  return (
    <div className="min-h-screen bg-[var(--theme-bg)] font-outfit pb-12 relative">
      
      {/* MODAL GOOGLE SHEET */}
      {showSheetModal && (
        <ModalShell onClose={() => setShowSheetModal(false)} closeOnEscape={false} panelRef={sheetDialogRef} labelledBy="sheet-dialog-title" panelClassName="max-w-sm p-6 sm:p-8">
            <div className="flex justify-between items-start mb-6">
              <div className="text-left">
                <h3 id="sheet-dialog-title" className="font-outfit text-xl font-bold">Base de données</h3>
                <p className="font-outfit text-[10px] font-black uppercase tracking-widest text-[var(--theme-accent)] mt-1">Google Sheets ID</p>
              </div>
              <button type="button" onClick={() => setShowSheetModal(false)} aria-label="Fermer la fenêtre" className="flex h-11 w-11 items-center justify-center rounded-full opacity-50 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]">
                <X size={18} />
              </button>
            </div>
            <input 
              ref={sheetInputRef}
              id="spreadsheet-id"
              type="text"
              aria-label="Identifiant Google Sheets"
              autoComplete="off"
              value={tempSheetId}
              onChange={(e) => setTempSheetId(e.target.value)}
              className="min-h-12 w-full rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-5 py-4 font-mono text-xs outline-none focus:border-[var(--theme-accent)] focus:ring-2 focus:ring-[var(--theme-accent)]/30"
            />
            <button 
              type="button"
              onClick={() => { onEditSpreadsheet(tempSheetId); setShowSheetModal(false); }}
              className="mt-6 min-h-14 w-full rounded-2xl border-2 border-transparent font-black text-xs uppercase tracking-widest active:scale-95 transition-transform"
              style={{
                background: 'linear-gradient(var(--theme-action-bg), var(--theme-action-bg)) padding-box, var(--theme-accent-gradient) border-box',
                color: 'var(--theme-action-ink)',
              }}
            >
              Confirmer
            </button>
        </ModalShell>
      )}

      {showAvatarModal && (
        <ModalShell onClose={() => setShowAvatarModal(false)} closeOnEscape={false} panelRef={avatarDialogRef} labelledBy="avatar-dialog-title" panelClassName="max-w-sm p-5">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 id="avatar-dialog-title" className="mt-1 font-outfit text-lg font-semibold text-[var(--theme-text)]">Choisir un avatar</h2>
              </div>
              <button type="button" onClick={() => setShowAvatarModal(false)} aria-label="Fermer" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--theme-text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"><X size={18} /></button>
            </div>
            <div className="grid grid-cols-4 gap-x-2 gap-y-4">
              {AVATAR_PRESETS.map((url, idx) => {
                const selected = userAvatar === url;
                return (
                  <button
                    key={url}
                    ref={idx === 0 ? avatarOptionRef : undefined}
                    type="button"
                    onClick={() => { handleChange(updateAvatar, url); setShowAvatarModal(false); }}
                    aria-label={`Choisir l’avatar ${idx + 1}`}
                    aria-pressed={selected}
                    className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)] ${selected ? 'scale-105 border-[var(--theme-accent)]' : 'border-transparent opacity-70'}`}
                  >
                    <Avatar3D src={url} size={56} primary="transparent" borderWidth={0} />
                  </button>
                );
              })}
            </div>
        </ModalShell>
      )}

      {showManualSession && (
        <ManualSessionModal
          token={userToken}
          spreadsheetId={spreadsheetId}
          ratingScale={ratingScale}
          onClose={() => setShowManualSession(false)}
          onSaved={() => {
            setShowManualSession(false);
            onSessionAdded?.();
          }}
        />
      )}

      {/* 
        Remplacement du header par un Spacer intelligent (pt) 
        qui pousse le contenu sous le AppHeader général flottant 
      */}
      <main
        className="space-y-7 px-4"
        style={{
          paddingTop: 'calc(var(--header-page-offset, calc(var(--header-total-height, 96px) - 44px)) + 0.75rem)',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 3rem)',
        }}
      >
        {(saveStatus === 'success' || saveStatus === 'error') && (
          <p
            role={saveStatus === 'error' ? 'alert' : 'status'}
            aria-live={saveStatus === 'error' ? 'assertive' : 'polite'}
            className={`rounded-2xl px-4 py-3 text-center font-outfit text-[12px] ${saveStatus === 'error' ? 'bg-red-500/10 text-red-500' : 'bg-emerald-500/10 text-emerald-600'}`}
          >
            {saveStatus === 'success' ? 'Tes préférences sont enregistrées.' : 'La sauvegarde a échoué. Vérifie ta connexion puis réessaie.'}
          </p>
        )}
        
        <section className="pb-2">
          <h1 className="mb-4 font-outfit text-lg font-semibold text-[var(--theme-text)]">Nom &amp; avatar</h1>
          <div className="flex items-center gap-4">
          <button type="button" onClick={() => setShowAvatarModal(true)} aria-label="Modifier l’avatar" className="group relative shrink-0 rounded-full p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]">
            <span className="absolute inset-0 rounded-full border-2 border-[var(--theme-accent)] transition-transform group-hover:scale-105" aria-hidden="true" />
            <Avatar3D src={userAvatar} size={72} primary="transparent" borderWidth={0} />
            <span className="absolute bottom-0 right-0 grid h-6 w-6 place-items-center rounded-full border-2 border-[var(--theme-bg)] bg-[var(--theme-accent)] text-[var(--theme-action-ink)]" aria-hidden="true"><Edit2 size={11} /></span>
          </button>
          <div className="min-w-0 flex-1">
            <label htmlFor="profile-display-name" className="sr-only">Nom affiché dans l’application</label>
            <div className="relative">
              <input
                id="profile-display-name"
                type="text"
                autoComplete="nickname"
                maxLength={40}
                value={userName}
                onChange={(e) => handleChange(updateUserName, e.target.value)}
                placeholder="Prénom"
                className="w-full bg-transparent py-1 pr-7 font-outfit text-[17px] font-semibold text-[var(--theme-text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]/50"
              />
              <Edit2 size={13} aria-hidden="true" className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-[var(--theme-text-secondary)]" />
            </div>
            <p className="mt-1 truncate font-outfit text-[11px] text-[var(--theme-text)] opacity-40">{userEmail || 'Adresse e-mail indisponible'}</p>
          </div>
          </div>
        </section>

        <section>
          <details className="group border-b border-[var(--theme-border)]">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-accent)] [&::-webkit-details-marker]:hidden">
              <span className="font-outfit text-[15px] font-semibold text-[var(--theme-text)]">Apparence</span>
              <span className="flex items-center gap-2">
                <span className="font-outfit text-[11px] text-[var(--theme-text-secondary)]">{themeMode === 'system' ? 'Automatique' : themeMode === 'dark' ? 'Sombre' : 'Clair'} · {ACCENT_PALETTES[accentPalette]?.name || ACCENT_PALETTES.classic.name}</span>
                <ChevronDown size={16} className="text-[var(--theme-text-secondary)] transition-transform group-open:rotate-180" aria-hidden="true" />
              </span>
            </summary>
            <div className="pb-3">
            <ProfileRow label="Thème">
              <div role="group" aria-label="Choisir le thème" className="flex items-center gap-1 rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg)] p-0.5">
                <button type="button" aria-label="Thème clair" aria-pressed={themeMode === 'light'} onClick={() => handleChange(toggleDarkMode, 'light')} className={`flex h-9 w-9 items-center justify-center rounded-full border-2 border-transparent transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)] ${themeMode === 'light' ? 'text-[var(--theme-action-ink)]' : 'opacity-50'}`} style={themeMode === 'light' ? { background: 'linear-gradient(var(--theme-action-bg), var(--theme-action-bg)) padding-box, var(--theme-accent-gradient) border-box' } : undefined}>
                  <Sun size={14} />
                </button>
                <button type="button" aria-label="Thème sombre" aria-pressed={themeMode === 'dark'} onClick={() => handleChange(toggleDarkMode, 'dark')} className={`flex h-9 w-9 items-center justify-center rounded-full border-2 border-transparent transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)] ${themeMode === 'dark' ? 'text-[var(--theme-action-ink)]' : 'opacity-50'}`} style={themeMode === 'dark' ? { background: 'linear-gradient(var(--theme-action-bg), var(--theme-action-bg)) padding-box, var(--theme-accent-gradient) border-box' } : undefined}>
                  <Moon size={14} />
                </button>
                <button type="button" aria-label="Thème automatique" aria-pressed={themeMode === 'system'} onClick={() => handleChange(toggleDarkMode, 'system')} className={`flex min-h-9 items-center gap-1 rounded-full border-2 border-transparent px-2.5 font-black text-[9px] uppercase tracking-widest transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)] ${themeMode === 'system' ? 'text-[var(--theme-action-ink)]' : 'opacity-50'}`} style={themeMode === 'system' ? { background: 'linear-gradient(var(--theme-action-bg), var(--theme-action-bg)) padding-box, var(--theme-accent-gradient) border-box' } : undefined}>
                  <Sparkles size={10} /> Auto
                </button>
              </div>
            </ProfileRow>
            <div className="py-4">
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <p className="font-outfit text-[12px] font-semibold text-[var(--theme-text)]">Couleur d’accent</p>
              </div>
              <div role="group" aria-label="Palettes de couleurs" className="grid grid-cols-2 gap-1.5">
                {Object.values(ACCENT_PALETTES).map((palette) => {
                  const isSelected = accentPalette === palette.key;
                  return (
                    <button
                      key={palette.key}
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={`Thème ${palette.name}`}
                      onClick={() => handleChange(updateAccentPalette, palette.key)}
                      className={`relative flex min-h-10 w-full items-center gap-2 rounded-lg px-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-accent)] ${isSelected ? 'bg-[color-mix(in_srgb,var(--theme-accent)_10%,transparent)]' : ''}`}
                      style={{
                        color: 'var(--theme-text)',
                      }}
                    >
                      <span className="flex shrink-0 items-center gap-0.5" aria-hidden="true">
                        {palette.swatches.map((color, index) => (
                          <span
                            key={`${palette.key}-${index}`}
                            className="h-2 w-2 rounded-full ring-1 ring-black/10"
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-outfit text-[11px] font-semibold">{palette.name}</span>
                      {isSelected && <Check size={13} className="shrink-0 text-[var(--theme-accent)]" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex items-center justify-between gap-3 pt-2.5">
                <div className="min-w-0">
                  <p className="font-outfit text-[12px] font-semibold text-[var(--theme-text)]">Accent Fiertés</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-label="Activer l’accent Fiertés"
                  aria-checked={prideAccentEnabled}
                  onClick={() => handleChange(updatePrideAccentEnabled, !prideAccentEnabled)}
                  className="relative h-7 w-12 shrink-0 rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
                  style={{
                    background: prideAccentEnabled
                      ? 'linear-gradient(var(--theme-action-bg), var(--theme-action-bg)) padding-box, var(--theme-accent-gradient) border-box'
                      : 'color-mix(in srgb, var(--theme-text) 12%, var(--theme-bg))',
                  }}
                >
                  <span
                    aria-hidden="true"
                    className="absolute top-1/2 h-[18px] w-[18px] -translate-y-1/2 rounded-full shadow-sm transition-all"
                    style={{
                      left: prideAccentEnabled ? 'calc(100% - 21px)' : '3px',
                      backgroundColor: prideAccentEnabled ? 'var(--theme-action-ink)' : 'var(--theme-text-secondary)',
                    }}
                  />
                </button>
              </div>
            </div>
            </div>
          </details>
        </section>

        <section>
          <details className="group border-b border-[var(--theme-border)]">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-accent)] [&::-webkit-details-marker]:hidden">
              <span className="font-outfit text-[15px] font-semibold text-[var(--theme-text)]">Notation</span>
              <span className="flex items-center gap-2">
                <span className="font-outfit text-[11px] text-[var(--theme-text-secondary)]">/{ratingScale}</span>
                <ChevronDown size={16} className="text-[var(--theme-text-secondary)] transition-transform group-open:rotate-180" aria-hidden="true" />
              </span>
            </summary>
            <div className="border-t border-[var(--theme-border)] pb-2">
            <ProfileRow label="Échelle de score">
              <button
                type="button"
                aria-label={`Échelle actuelle sur ${ratingScale}. Passer à ${ratingScale === 5 ? 10 : 5}.`}
                onClick={() => handleChange(updateRatingScale, ratingScale === 5 ? 10 : 5)}
                className="relative flex h-11 w-28 items-center rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg)] px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
              >
                <div 
                  className="absolute h-7 w-12 rounded-full border-2 border-transparent text-[var(--theme-action-ink)] transition-all duration-300 flex items-center justify-center shadow-md"
                  style={{
                    left: ratingScale === 5 ? '4px' : 'calc(100% - 48px - 4px)',
                    background: 'linear-gradient(var(--theme-action-bg), var(--theme-action-bg)) padding-box, var(--theme-accent-gradient) border-box',
                  }}
                >
                  <span className="font-outfit font-black text-[10px]">/{ratingScale}</span>
                </div>
                <div className="flex w-full justify-around text-[9px] font-black uppercase opacity-20 pointer-events-none">
                  <span>/5</span>
                  <span>/10</span>
                </div>
              </button>
            </ProfileRow>
            </div>
          </details>
        </section>

        {/* RÉGLAGES AVANCÉS */}
        <section>
          <h2 className="mb-2 font-outfit text-lg font-semibold text-[var(--theme-text)]">Réglages avancés</h2>
          <details
            ref={pricingSectionRef}
            onToggle={(e) => { if (e.currentTarget.open) onPricingSeen?.(); }}
            className="group border-y border-[var(--theme-border)]"
          >
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-outfit focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-accent)] [&::-webkit-details-marker]:hidden">
              <span>
                <span className="block text-[14px] font-semibold text-[var(--theme-text)]">Tarifs et forfaits</span>
              </span>
              <ChevronDown size={18} className="shrink-0 text-[var(--theme-text-secondary)] transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="border-t border-[var(--theme-border)]">
          <div className="divide-y divide-[var(--theme-border)]">
            <ProfileRow compact icon={CreditCard} label="Cinepass" sublabel="Abonnement mensuel">
              <div className="flex w-[132px] flex-col items-end gap-0.5">
                <div className="flex h-8 items-center gap-1">
                  <label htmlFor="cinepass-price" className="sr-only">Mensualité Cinepass en euros</label>
                  <input id="cinepass-price" type="text" inputMode="decimal" value={pricing?.monthlySub?.toString().replace('.', ',') || ''} onChange={(e) => handlePriceChange('monthlySub', e.target.value)} className="h-8 w-[72px] rounded-md bg-transparent text-right font-bold text-sm text-[var(--theme-text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]" />
                  <span aria-hidden="true" className="text-[11px] font-black opacity-30">€</span>
                </div>
                <div className="flex h-7 w-full items-center justify-end gap-1.5">
                  <label htmlFor="subscription-effective-date" className="whitespace-nowrap font-outfit text-[8px] opacity-40">Depuis</label>
                  <input id="subscription-effective-date" type="date" value={priceEffectiveDates.subscription} onChange={(e) => handlePriceEffectiveDateChange('subscription', e.target.value)} aria-label="Date du premier prélèvement au nouveau tarif d’abonnement" className="h-7 min-w-0 w-[104px] rounded-md bg-transparent px-0 font-outfit text-[9px] text-[var(--theme-text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]" />
                </div>
              </div>
            </ProfileRow>
            <ProfileRow compact icon={Ticket} label="Ticket" sublabel="Prix moyen hors-forfait">
              <div className="flex w-[132px] flex-col items-end gap-0.5">
                <div className="flex h-8 items-center gap-1">
                  <label htmlFor="ticket-price" className="sr-only">Prix moyen d’un ticket en euros</label>
                  <input id="ticket-price" type="text" inputMode="decimal" value={pricing?.ticketPrice?.toString().replace('.', ',') || ''} onChange={(e) => handlePriceChange('ticketPrice', e.target.value)} className="h-8 w-[72px] rounded-md bg-transparent text-right font-bold text-sm text-[var(--theme-text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]" />
                  <span aria-hidden="true" className="text-[11px] font-black opacity-30">€</span>
                </div>
                <div className="flex h-7 w-full items-center justify-end gap-1.5">
                  <label htmlFor="ticket-effective-date" className="whitespace-nowrap font-outfit text-[8px] opacity-40">Depuis</label>
                  <input id="ticket-effective-date" type="date" value={priceEffectiveDates.ticket} onChange={(e) => handlePriceEffectiveDateChange('ticket', e.target.value)} aria-label="Date d’effet du prix du ticket" className="h-7 min-w-0 w-[104px] rounded-md bg-transparent px-0 font-outfit text-[9px] text-[var(--theme-text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]" />
                </div>
              </div>
            </ProfileRow>
          </div>
            </div>
          </details>

          <details className="group border-b border-[var(--theme-border)]">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-outfit focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-accent)] [&::-webkit-details-marker]:hidden">
              <span>
                <span className="block text-[14px] font-semibold text-[var(--theme-text)]">Données</span>
              </span>
              <ChevronDown size={18} className="shrink-0 text-[var(--theme-text-secondary)] transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="border-t border-[var(--theme-border)]">
          <div className="divide-y divide-[var(--theme-border)]">
            <ProfileRow
              icon={Plus}
              label="Ajouter une séance"
              sublabel="Saisie manuelle · recherche TMDB"
              ariaLabel="Ajouter une séance manuellement"
              onClick={() => setShowManualSession(true)}
            >
              <ChevronRight size={16} className="opacity-30" />
            </ProfileRow>
            <ProfileRow 
              icon={Database} 
              label="Google Sheet" 
              sublabel={spreadsheetId}
              ariaLabel="Modifier l’identifiant Google Sheets"
              onClick={() => { setTempSheetId(spreadsheetId); setShowSheetModal(true); }}
            >
              <ChevronRight size={16} className="opacity-20" />
            </ProfileRow>
            
            <ProfileRow 
              icon={RefreshCw} 
              label="Synchronisation" 
              sublabel={syncStatus === 'syncing' ? 'Mise à jour en cours…' : syncStatus === 'success' ? 'Données synchronisées' : syncStatus === 'error' ? 'Échec — réessayer' : 'Forcer la mise à jour'}
              ariaLabel="Synchroniser les films à noter"
              disabled={syncStatus === 'syncing'}
              onClick={handleForceSync}
            >
              <div className={`${syncStatus === 'syncing' ? 'animate-spin text-[var(--theme-accent)]' : syncStatus === 'success' ? 'text-emerald-500' : syncStatus === 'error' ? 'text-red-500' : 'opacity-30'}`}>
                {syncStatus === 'success' ? <Check size={16} /> : syncStatus === 'error' ? <X size={16} /> : <RefreshCw size={16} />}
              </div>
            </ProfileRow>
          </div>
            </div>
          </details>
        </section>

        {/* LOGOUT */}
        <button 
          type="button"
          onClick={onLogout}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-[20px] border border-[var(--theme-border)] py-5 text-red-500 transition-colors active:bg-red-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
        >
          <LogOut size={16} />
          <span className="font-outfit text-[12px] font-black uppercase tracking-[0.2em]">Fermer la session</span>
        </button>

        {/* Lien secondaire */}
        <button
          type="button"
          onClick={onShowOnboarding}
          className="!mt-3 mx-auto block min-h-11 px-3 font-outfit text-[12px] text-[var(--theme-text-secondary)] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
        >
          Revoir la présentation
        </button>

      </main>
    </div>
  );
}