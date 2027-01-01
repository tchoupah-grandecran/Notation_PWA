import { useEffect, useRef, useState } from 'react';

const MAILS = [['Pathé', 'Confirmation de commande'], ['Ticketcine', 'Vos places pour…'], ['Cinéville', 'Confirmation']];
const TITLES = ['Réserve ta place, on la retrouve.', 'Ton billet devient une fiche.', 'Prépare ton carnet.'];
const TEXTS = [
  'Grand Écran repère tes billets dans Gmail, et seulement là. Les autres messageries ne sont pas supportées.',
  'Après la séance, Grand Écran te proposera de noter le film. Une fois fait, le mail passe alors en lu et est taggué "Noté" sur ta boite mail.',
  'Tu pourras tout changer dans ton profil.',
];
const muted = 'text-[var(--theme-text-secondary)]';
const line = 'border-[var(--theme-border)]';

const Poster = () => (
  <svg viewBox="0 0 200 240" preserveAspectRatio="xMidYMid slice" className="block h-[200px] w-full" role="img" aria-label="Affiche d’exemple">
    <rect width="200" height="240" fill="#16233F" />
    <circle cx="132" cy="78" r="46" fill="#F2C46D" />
    <path d="M0 170Q60 130 120 165T200 150V240H0Z" fill="#8E3B46" />
    <path d="M0 200Q80 175 200 205V240H0Z" fill="#0F1220" />
    <text x="16" y="44" fill="#F0EAD6" fontSize="17" className="font-galinoy italic">Les Nuits claires</text>
  </svg>
);

const getMailHref = () => {
  if (typeof navigator === "undefined") return "https://mail.google.com";
  const ua = navigator.userAgent;

  // Android : tentative d'intent vers l'app Gmail avec repli web
  if (/Android/i.test(ua)) {
    return "intent://mail.google.com/#Intent;scheme=https;package=com.google.android.gm;end";
  }

  return "https://mail.google.com";
};

const MailStep = () => {
  const mailHref = getMailHref();

  return (
    <>
      <ul className="film-ticket-cut bg-[var(--theme-surface)] px-5 pb-6 pt-2">
        {MAILS.map(([from, subject]) => (
          <li key={from} className={`flex justify-between gap-3 border-b py-3 text-[13px] ${line}`}>
            <strong>{from}</strong>
            <span className={muted}>{subject}</span>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-[14px] leading-relaxed">
        <strong>Envie d’essayer ?</strong>
        <br />
        <span className={muted}>
          Remets en non lu le mail d’une séance passée (moins de 6 mois, jamais noté).
        </span>
      </p>
      <a
        href={mailHref}
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-11 items-center self-start text-[14px] text-[var(--theme-accent)] underline underline-offset-4"
      >
        Ouvrir Gmail
      </a>
    </>
  );
};

const NoteStep = () => (
  <>
    <div className={`flex items-center gap-3 rounded-2xl border bg-[var(--theme-surface)] px-4 py-2.5 ${line}`}>
      <span className="h-2 w-2 rounded-full bg-[var(--compare-blue)]" aria-label="Non lu" />
      <p className="text-[12px]"><strong>Pathé</strong><br /><span className={muted}>Confirmation de commande</span></p>
    </div>
    <p aria-hidden="true" className="text-center leading-7 text-[var(--theme-accent)]">↓</p>
    <div className="mx-auto w-[240px] shrink-0 overflow-hidden rounded-[36px] border-[6px] border-[#2A2A2C] bg-[var(--theme-surface)]">
      <Poster />
      <div className="relative -mt-4 space-y-2.5 rounded-t-[20px] bg-[var(--theme-surface)] p-3.5">
        <p className="font-galinoy text-[22px] italic">Les Nuits claires</p>
        <p className="text-center text-[28px] tracking-[4px] text-[var(--theme-accent)]" aria-label="Exemple : 4 sur 5">★★★★<span className="opacity-25">★</span></p>
        <p className={`text-center text-[10px] ${muted}`}>12/12/2026, 20:30, salle 2</p>
        <p className="rounded-full bg-[var(--theme-text)] py-2 text-center text-[15px] text-[var(--theme-surface)]">Noter</p>
      </div>
    </div>
  </>
);

export function Onboarding({ userName, ratingScale, canChangeScale, onDone }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(null); // null : non modifié
  const [scale, setScale] = useState(null);
  const dialogRef = useRef(null);
  const titleRef = useRef(null);
  const currentScale = scale ?? (Number(ratingScale) || 5);

  useEffect(() => { titleRef.current?.focus(); }, [step]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') return onDone(null);
      if (event.key !== 'Tab') return undefined;
      const items = dialogRef.current?.querySelectorAll('a[href], button:not([disabled]), input');
      if (!items?.length) return undefined;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      return undefined;
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onDone]);

  const next = () => (step < 2 ? setStep(step + 1) : onDone({ name: name?.trim(), scale }));

  return (
    <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="onboarding-title" className="fixed inset-0 z-[200] overflow-y-auto bg-[var(--theme-bg)] font-outfit text-[var(--theme-text)]">
      <div className="mx-auto flex min-h-full max-w-md flex-col px-7 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-[calc(env(safe-area-inset-top)+1rem)]">
        <header className="flex items-center justify-between">
          <div className="flex gap-1.5" role="img" aria-label={`Étape ${step + 1} sur 3`}>
            {TITLES.map((title, i) => <span key={title} className={`h-[3px] w-[22px] rounded-full ${i <= step ? 'bg-[var(--theme-accent)]' : 'bg-[var(--theme-border)]'}`} />)}
          </div>
          <button type="button" onClick={() => onDone(null)} className={`min-h-11 text-[14px] ${muted}`}>Passer</button>
        </header>

        <h1 id="onboarding-title" ref={titleRef} tabIndex={-1} className="mb-3 mt-4 font-galinoy text-[40px] italic leading-[1.04] outline-none">{TITLES[step]}</h1>
        <p className={`mb-6 text-[14px] leading-relaxed ${muted}`}>{TEXTS[step]}</p>

        <div className="flex flex-col pb-6">
          {step === 0 && <MailStep />}
          {step === 1 && <NoteStep />}
          {step === 2 && (
            <>
              <label htmlFor="onboarding-name" className="mb-2 text-[14px]">Ton pseudo</label>
              <input id="onboarding-name" value={name ?? (userName === 'Cinéphile' ? '' : userName ?? '')} placeholder="Cinéphile" onChange={(e) => setName(e.target.value)} maxLength={30} className={`min-h-12 rounded-2xl border bg-[var(--theme-surface)] px-4 text-[16px] outline-none focus:border-[var(--theme-accent)] ${line}`} />
              {canChangeScale && (
                <>
                  <p className="mb-2 mt-6 text-[14px]">Tu notes sur</p>
                  <div className="flex gap-1 rounded-full bg-[var(--theme-surface)] p-1">
                    {[5, 10].map((value) => (
                      <button key={value} type="button" aria-pressed={currentScale === value} onClick={() => setScale(value)} className={`min-h-12 flex-1 rounded-full font-semibold ${currentScale === value ? 'bg-[var(--theme-action-bg)] text-[var(--theme-action-ink)]' : ''}`}>{value}</button>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>

        <div className="mt-auto flex gap-3">
          {step > 0 && <button type="button" onClick={() => setStep(step - 1)} className={`min-h-[52px] rounded-full border px-5 text-[14px] ${line}`}>Retour</button>}
          <button type="button" onClick={next} className="min-h-[52px] flex-1 rounded-full bg-[var(--theme-action-bg)] text-[15px] font-semibold text-[var(--theme-action-ink)]">{step < 2 ? 'Continuer' : 'Accéder à l\'application'}</button>
        </div>
      </div>
    </div>
  );
}