import { useState } from 'react';

const TABS = ['Habitudes', 'Goûts', 'Abonnement'];
const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const DAYS = [['L', 1], ['M', 2], ['M', 3], ['J', 4], ['V', 5], ['S', 6], ['D', 0]];
const SLOTS = ['Matin', 'Après-midi', 'Soirée', 'Nuit'];
const ACCENT = 'var(--theme-accent)';
const ABOVE = 'var(--compare-blue)';
const BELOW = '#C9761F';
const RULE = 'color-mix(in srgb, var(--theme-border) 60%, transparent)';
const SOFT = 'color-mix(in srgb, var(--theme-text) 14%, transparent)';

const num = (v, d = 0) => v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const euro = (v, d = 0) => `${num(v, d)} €`;
const hours = (m) => `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, '0')}`;
const signed = (v, d, unit = '') => `${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(v), d)}${unit}`;
const slotOf = (time) => {
  const match = /^(\d{1,2}):/.exec(String(time || '').trim());
  if (!match) return null;
  const h = Number(match[1]);
  return h < 12 ? 'Matin' : h < 18 ? 'Après-midi' : h < 22 ? 'Soirée' : 'Nuit';
};

function Section({ title, note, children }) {
  return (
    <section className="border-t pt-4 mt-7" style={{ borderColor: RULE }}>
      <div className="flex justify-between items-baseline gap-3 mb-3">
        <h3 className="text-[15px] font-semibold">{title}</h3>
        {note && <span className="text-[11px] opacity-55 text-right">{note}</span>}
      </div>
      {children}
    </section>
  );
}

function Spark({ values }) {
  const data = values.filter(Number.isFinite);
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const range = Math.max(...data) - min || 1;
  const points = data.map((v, i) => `${(i / (data.length - 1)) * 80},${19 - ((v - min) / range) * 16}`).join(' ');
  return (
    <svg viewBox="0 0 80 22" width="80" height="22" aria-hidden="true">
      <polyline points={points} fill="none" stroke={ACCENT} strokeWidth="2" />
    </svg>
  );
}

function Kpis({ items }) {
  return (
    <div className="grid grid-cols-3 gap-3 mt-5">
      {items.map(([value, label, spark]) => (
        <div key={label}>
          <p className="text-[23px] font-semibold leading-tight">{value}</p>
          <p className="text-[11px] opacity-55 mb-1">{label}</p>
          <Spark values={spark} />
        </div>
      ))}
    </div>
  );
}

/* Écarts à la moyenne, de part et d'autre d'un axe central */
function Deviations({ reference, rows, format }) {
  const valid = rows.filter(([, v]) => Number.isFinite(v));
  if (!valid.length) return null;
  const max = Math.max(...valid.map(([, v]) => Math.abs(v))) || 1;
  return (
    <div className="rounded-xl p-3 mt-3 space-y-2" style={{ background: 'color-mix(in srgb, var(--theme-text) 5%, transparent)' }}>
      <p className="text-[11px] opacity-55">Écart à la moyenne : {reference}</p>
      {valid.map(([year, v]) => (
        <div key={year} className="grid grid-cols-[36px_1fr_68px] gap-2 items-center text-[12px]">
          <b>{year}</b>
          <div className="relative h-[9px]">
            <i className="absolute left-1/2 w-px h-full" style={{ background: 'var(--theme-text)' }} />
            <i className="absolute h-full" style={{ [v >= 0 ? 'left' : 'right']: '50%', width: `${(Math.abs(v) / max) * 46}%`, background: v >= 0 ? ABOVE : BELOW }} />
          </div>
          <b className="text-right" style={{ color: v >= 0 ? ABOVE : BELOW }}>{format(v)}</b>
        </div>
      ))}
    </div>
  );
}

function Lines({ series, labels, label }) {
  const all = series.flatMap((s) => s.values).filter(Number.isFinite);
  if (!all.length) return null;
  const max = Math.max(...all) || 1;
  const x = (i, n) => (n > 1 ? (i / (n - 1)) * 320 : 160);
  return (
    <>
      <svg viewBox="-4 0 328 110" className="w-full" role="img" aria-label={label}>
        {[10, 55, 100].map((y) => <line key={y} x1="0" x2="320" y1={y} y2={y} stroke="var(--theme-border)" />)}
        {series.map((s) => {
          const points = s.values.map((v, i) => (Number.isFinite(v) ? [x(i, s.values.length), 100 - (v / max) * 90] : null)).filter(Boolean);
          return (
            <g key={s.name}>
              <polyline points={points.join(' ')} fill="none" stroke={s.color} strokeWidth="2.5" strokeDasharray={s.dash} />
              {points.length === 1 && <circle cx={points[0][0]} cy={points[0][1]} r="4" fill={s.color} />}
            </g>
          );
        })}
      </svg>
      <div className="flex justify-between text-[10px] opacity-55">{labels.map((l) => <span key={l}>{l}</span>)}</div>
      <div className="flex flex-wrap gap-x-4 mt-2 text-[11px]">
        {series.map((s) => <span key={s.name} style={{ color: s.color }}>{s.dash ? '- - ' : '— '}{s.name}</span>)}
      </div>
    </>
  );
}

function Columns({ data, gaps }) {
  const max = Math.max(...data.map(([, v]) => v), 1);
  return (
    <div className="flex gap-1 items-end">
      {data.map(([key, v], i) => (
        <div key={i} className="flex-1 min-w-0 flex flex-col items-center gap-1 text-[9px]">
          <span className="opacity-55">{v}</span>
          <div className="w-full rounded-t" style={{ height: (v / max) * 72, background: ACCENT }} />
          <span className="opacity-55 whitespace-nowrap">{key}</span>
          {gaps && (
            <b className="whitespace-nowrap" style={{ color: gaps[i] > 0 ? ABOVE : gaps[i] < 0 ? BELOW : undefined }}>
              {gaps[i] == null ? '—' : signed(gaps[i], Number.isInteger(gaps[i]) ? 0 : 1)}
            </b>
          )}
        </div>
      ))}
    </div>
  );
}

function Ranking({ rows, color, total }) {
  const [open, setOpen] = useState(false);
  if (!rows.length) return <p className="text-[12px] opacity-55">Aucune donnée renseignée.</p>;
  return (
    <>
      {(open ? rows : rows.slice(0, 5)).map(({ name, count }) => (
        <div key={name} className="grid grid-cols-[92px_1fr_72px] gap-2 items-center text-[12px] py-1">
          <span className="truncate">{name}</span>
          <div className="h-[9px] rounded-full" style={{ width: `${(count / rows[0].count) * 100}%`, background: color }} />
          <span className="text-right whitespace-nowrap">
            {total ? Math.round((count / total) * 100) : 0} % <span className="opacity-55">({count})</span>
          </span>
        </div>
      ))}
      {rows.length > 5 && (
        <button type="button" onClick={() => setOpen(!open)} className="min-h-11 text-[12px] font-semibold" style={{ color: ACCENT }}>
          {open ? 'Réduire' : `Voir les ${rows.length - 5} autres`}
        </button>
      )}
    </>
  );
}

/* VO à gauche, VF à droite, volumes dans la barre et % VO à côté */
function Languages({ rows }) {
  return (
    <>
      {rows.map(([year, vo, vf]) => (
        <div key={year} className="grid grid-cols-[36px_1fr_40px] gap-2 items-center text-[11px] py-1">
          <b>{year}</b>
          <div className="flex h-5 rounded overflow-hidden font-semibold">
            {vo > 0 && <div className="flex items-center justify-start px-1.5 min-w-[28px]" style={{ flex: `${vo} 1 0`, background: ACCENT, color: 'var(--theme-bg)' }}>{vo}</div>}
            {vf > 0 && <div className="flex items-center justify-end px-1.5 min-w-[28px]" style={{ flex: `${vf} 1 0`, background: SOFT }}>{vf}</div>}
          </div>
          <b className="text-right" style={{ color: ACCENT }}>{vo + vf ? `${Math.round((vo / (vo + vf)) * 100)} %` : '—'}</b>
        </div>
      ))}
      <p className="text-[11px] mt-1"><span style={{ color: ACCENT }}>■ VO</span><span className="opacity-55 ml-3">■ VF</span><span className="opacity-55 float-right">% VO</span></p>
    </>
  );
}

/* Deux barres séparées : un film peut être nouveau et revu la même année */
function Discoveries({ rows }) {
  const max = Math.max(...rows.flatMap(([, a, b]) => [a, b]), 1);
  return (
    <>
      {rows.map(([year, ...values]) => (
        <div key={year} className="grid grid-cols-[36px_1fr] gap-2 items-center text-[11px] py-1.5">
          <b>{year}</b>
          <div className="space-y-1">
            {values.map((v, i) => (
              <div key={i} className="flex items-center gap-2">
                <div className="h-2 rounded-full" style={{ width: `${(v / max) * 85}%`, background: i ? ABOVE : ACCENT }} />
                <span className="opacity-55">{v}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
      <p className="text-[11px] mt-1"><span style={{ color: ACCENT }}>■ Nouveaux</span><span className="ml-3" style={{ color: ABOVE }}>■ Revus</span></p>
    </>
  );
}

function Fold({ title, count, children }) {
  return (
    <details className="border-t mt-7" style={{ borderColor: RULE }}>
      <summary className="min-h-12 flex items-center justify-between cursor-pointer text-[14px] font-medium">
        <span>{title}</span><span className="text-[12px] opacity-55">{count} ▾</span>
      </summary>
      {children}
    </details>
  );
}

export function RawStatsView({ historyData, pricing, ratingScale = 5, onClose, computeMetrics, getPricingEvents }) {
  const [tab, setTab] = useState(0);
  const all = computeMetrics('all', '', historyData, pricing, ratingScale);
  const sessions = all.timeline;
  const dated = sessions.filter((s) => s.normalized.date);
  const sessionYears = dated.map((s) => Number(s.normalized.date.year));
  const firstYear = Math.min(...sessionYears);
  const lastYear = Math.max(new Date().getFullYear(), ...sessionYears);
  const years = dated.length
    ? Array.from({ length: lastYear - firstYear + 1 }, (_, i) => String(firstYear + i))
    : [];
  const byYear = years.map((year) => computeMetrics('year', year, historyData, pricing, ratingScale));

  /* Mois couverts : une année incomplète est comparée sur son rythme, pas sur son total */
  const now = new Date();
  const first = dated[0]?.normalized.date;
  const covered = years.map((y) => {
    const start = Number(y) === Number(first.year) ? Number(first.month) : 1;
    const end = Number(y) === now.getFullYear() ? now.getMonth() + 1 : 12;
    return Math.max(1, end - start + 1);
  });
  const rates = byYear.map((m, i) => m.sessionCount / covered[i]);
  const rate = dated.length / (covered.reduce((a, b) => a + b, 0) || 1);

  const seen = new Set();
  const rewatched = new Set();
  const perYear = Object.fromEntries(years.map((y) => [y, { fresh: new Set(), again: new Set() }]));
  const heat = {};
  [...dated]
    .sort((a, b) => a.normalized.date.iso.localeCompare(b.normalized.date.iso))
    .forEach((s) => {
      const { date, movieKey } = s.normalized;
      const year = perYear[String(date.year)];
      if (seen.has(movieKey)) {
        year.again.add(movieKey);
        rewatched.add(movieKey);
      } else {
        year.fresh.add(movieKey);
        seen.add(movieKey);
      }
      const slot = slotOf(s.heure);
      if (slot) heat[`${slot}-${date.weekday}`] = (heat[`${slot}-${date.weekday}`] || 0) + 1;
    });
  const heatMax = Math.max(...Object.values(heat), 1);
  const withGenre = sessions.filter((s) => s.normalized.genres.length).length;
  const sumCounts = (rows) => rows.reduce((sum, row) => sum + row.count, 0);

  /* Écart de chaque mois de l'année en cours à la moyenne du même mois */
  const currentIndex = years.indexOf(String(now.getFullYear()));
  const monthGaps = MONTHS.map((_, m) => {
    if (currentIndex < 0 || m > now.getMonth()) return null;
    const counts = byYear
      .filter((_, i) => {
        const afterStart = i > 0 || m + 1 >= Number(first.month);
        const beforeNow = Number(years[i]) < now.getFullYear() || m <= now.getMonth();
        return afterStart && beforeNow;
      })
      .map((metric) => metric.filmsByMonth[m].count);
    if (counts.length < 2) return null;
    const average = counts.reduce((a, b) => a + b, 0) / counts.length;
    return Math.round((byYear[currentIndex].filmsByMonth[m].count - average) * 10) / 10;
  });

  const durations = sessions.map((s) => s.normalized.durationMinutes).filter(Number.isFinite);
  const durationBins = [['<1h30', 0, 90], ['1h30-2h', 90, 120], ['2h-2h30', 120, 150], ['≥2h30', 150, Infinity]]
    .map(([label, min, max]) => [label, durations.filter((d) => d >= min && d < max).length]);

  const step = ratingScale / 10;
  const ratings = sessions.map((s) => s.normalized.rating).filter(Number.isFinite);
  const ratingBins = Array.from({ length: 11 }, (_, i) => [
    num(i * step, (i * step) % 1 ? 1 : 0),
    ratings.filter((r) => Math.round(r / step) === i).length,
  ]).filter(([, count], i) => i > 0 || count > 0);

  const cost = all.totalSubCost;
  const value = all.totalStandardValue;
  const costPer = all.sessionCount ? cost / all.sessionCount : 0;
  const yearCost = byYear.map((m) => (m.sessionCount ? m.costPerFilm : null));
  let sumCost = 0;
  let sumValue = 0;
  const cumulCost = byYear.map((m) => (sumCost += m.totalSubCost));
  const cumulValue = byYear.map((m) => (sumValue += m.totalStandardValue));

  /* Seuil de rentabilité sur l'année la plus récente */
  const last = byYear[byYear.length - 1];
  const lastMonths = covered[covered.length - 1] || 0;
  const breakEven = last && last.sessionCount && lastMonths
    ? (last.totalSubCost / lastMonths) / (last.totalStandardValue / last.sessionCount)
    : null;
  const lastStart = byYear.length === 1 ? 12 - lastMonths : 0;
  const profitable = last?.filmsByMonth.slice(lastStart, lastStart + lastMonths).filter((m) => m.count >= breakEven).length;

  const prices = ['ticket', 'subscription']
    .flatMap((type) => getPricingEvents(pricing, type).filter((e) => !e.baseline).map((e) => ({ ...e, type })))
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
  const currentPrices = [
    ['Place', pricing?.ticketPrice ?? pricing?.default?.ticketPrice ?? pricing?.default?.ticket],
    ['Abonnement', pricing?.monthlySub ?? pricing?.default?.monthlySub ?? pricing?.default?.sub],
  ].filter(([, v]) => v !== undefined && v !== '');

  return (
    <div className="fixed inset-0 z-[300] flex flex-col font-outfit" style={{ background: 'var(--theme-bg)', color: 'var(--theme-text)' }} role="dialog" aria-modal="true" aria-labelledby="raw-stats-title">
      <header className="px-5 pt-[calc(env(safe-area-inset-top)+.75rem)] border-b" style={{ borderColor: RULE }}>
        <div className="flex items-center gap-3">
          <button type="button" onClick={onClose} aria-label="Retour au Bilan" className="w-10 h-10 text-[24px]">‹</button>
          <h2 id="raw-stats-title" className="font-galinoy italic text-[28px] leading-none">Données brutes</h2>
        </div>
        <div className="grid grid-cols-3 mt-2" role="tablist">
          {TABS.map((name, i) => (
            <button key={name} type="button" role="tab" aria-selected={tab === i} onClick={() => setTab(i)} className={`min-h-11 text-[14px] border-b-[3px] ${tab === i ? 'font-semibold' : 'opacity-55'}`} style={{ borderColor: tab === i ? ACCENT : 'transparent' }}>
              {name}
            </button>
          ))}
        </div>
      </header>

      <main key={tab} className="flex-1 overflow-y-auto scrollbar-hide px-5 pb-[calc(env(safe-area-inset-bottom)+2rem)]">
        <div className="max-w-[640px] mx-auto">
          {tab === 0 && (
            <>
              <Kpis items={[
                [num(all.sessionCount), 'séances', byYear.map((m) => m.sessionCount)],
                [num(rate, 1), 'par mois', rates],
                [all.avgDuration == null ? '—' : hours(all.avgDuration), 'durée moyenne', byYear.map((m) => m.avgDuration)],
              ]} />
              <Section title="Séances par année" note={`${num(dated.length)} au total`}>
                <Columns data={years.map((y, i) => [y, byYear[i].sessionCount])} />
                <Deviations reference={`${num(rate, 1)} séances par mois`} rows={years.map((y, i) => [y, rate ? (rates[i] / rate - 1) * 100 : null])} format={(v) => signed(v, 0, ' %')} />
              </Section>
              {currentIndex >= 0 && (
                <Section title={`${years[currentIndex]} mois par mois`} note={`${byYear[currentIndex].sessionCount} séances`}>
                  <Columns data={byYear[currentIndex].filmsByMonth.map((m, i) => [MONTHS[i], m.count])} gaps={monthGaps} />
                  <p className="text-[11px] opacity-55 mt-2">Sous chaque mois : écart en séances à la moyenne du même mois, toutes années.</p>
                </Section>
              )}
              <Section title="Quand vas-tu au cinéma ?" note="Plus foncé = plus souvent">
                <div className="grid grid-cols-[64px_repeat(7,1fr)] gap-1 items-center text-[10px]">
                  <span />
                  {DAYS.map(([d, i]) => <span key={i} className="text-center">{d}</span>)}
                  {SLOTS.map((slot) => [
                    <span key={slot} className="opacity-55">{slot}</span>,
                    ...DAYS.map(([, day]) => {
                      const count = heat[`${slot}-${day}`] || 0;
                      return <div key={slot + day} title={`${count} séance(s)`} aria-label={`${slot}, jour ${day} : ${count}`} className="h-6 rounded" style={{ background: `color-mix(in srgb, var(--theme-accent) ${count ? 20 + (count / heatMax) * 80 : 7}%, transparent)` }} />;
                    }),
                  ])}
                </div>
              </Section>
              <Section title="Durée des films" note="En séances">
                <Columns data={durationBins} />
                {all.avgDuration != null && <Deviations reference={hours(all.avgDuration)} rows={years.map((y, i) => [y, byYear[i].avgDuration == null ? null : byYear[i].avgDuration - all.avgDuration])} format={(v) => signed(v, 0, ' min')} />}
              </Section>
              <Section title="Découvertes et retours" note={`${rewatched.size} films revus au total`}>
                <Discoveries rows={years.map((y) => [y, perYear[y].fresh.size, perYear[y].again.size])} />
              </Section>
              <Fold title="Toutes les séances" count={sessions.length}>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-[12px] text-left">
                    <thead className="opacity-55"><tr>{['Date', 'Film', 'Note', 'Salle', 'Siège', 'Durée'].map((h) => <th key={h} className="py-2 pr-3 font-medium">{h}</th>)}</tr></thead>
                    <tbody>
                      {[...sessions].reverse().map((s, i) => (
                        <tr key={i} className="border-t" style={{ borderColor: RULE }}>
                          {[s.date, s.titre, s.note, s.salle, s.siege, s.duree].map((cell, j) => <td key={j} className="py-2 pr-3">{cell || '—'}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Fold>
            </>
          )}

          {tab === 1 && (
            <>
              <Kpis items={[
                [all.avgNote == null ? '—' : `${num(all.avgNote, 1)} / ${ratingScale}`, 'note moyenne', byYear.map((m) => m.avgNote)],
                [num(all.genreCounts.length), 'genres', byYear.map((m) => m.genreCounts.length)],
                [all.voPct == null ? '—' : `${all.voPct} %`, 'en VO', byYear.map((m) => m.voPct)],
              ]} />
              <Section title="Répartition des notes" note={`${ratings.length} séances notées`}>
                <Columns data={ratingBins} />
              </Section>
              {all.avgNote != null && (
                <Section title="Note moyenne par année" note={`Sur ${ratingScale}`}>
                  <Lines label="Note moyenne par année" labels={years} series={[
                    { name: 'Année', values: byYear.map((m) => m.avgNote), color: ACCENT },
                    { name: 'Moyenne globale', values: years.map(() => all.avgNote), color: 'var(--theme-text)', dash: '4 4' },
                  ]} />
                  <Deviations reference={num(all.avgNote, 1)} rows={years.map((y, i) => [y, byYear[i].avgNote == null ? null : byYear[i].avgNote - all.avgNote])} format={(v) => signed(v, 1)} />
                </Section>
              )}
              <Section title="VO et VF" note="En séances">
                <Languages rows={years.map((y, i) => [y, byYear[i].voCount, byYear[i].vfCount])} />
              </Section>
              <Section title="Genres" note="% des séances, plusieurs genres possibles"><Ranking total={withGenre} rows={all.genreCounts} color="#F4C95D" /></Section>
              <Section title="Salles" note={`${all.roomCount} / ${all.sessionCount} renseignées`}><Ranking total={sumCounts(all.summary.roomCounts)} rows={all.summary.roomCounts} color={ACCENT} /></Section>
              <Section title="Sièges" note={`${all.seatCount} / ${all.sessionCount} renseignés`}><Ranking total={sumCounts(all.summary.seatCounts)} rows={all.summary.seatCounts} color="#6E8CFF" /></Section>
            </>
          )}

          {tab === 2 && (
            <>
              <Kpis items={[
                [euro(cost), 'dépensés', byYear.map((m) => m.totalSubCost)],
                [all.sessionCount ? euro(costPer, 2) : '—', 'par séance', yearCost],
                [euro(value - cost), 'économisés', byYear.map((m) => m.savings)],
              ]} />
              <Section title="Dépense et valeur des billets" note="Cumul par année">
                <Lines label="Valeur des billets et coût de l’abonnement cumulés" labels={years} series={[
                  { name: `Billets ${euro(value)}`, values: cumulValue, color: ACCENT },
                  { name: `Abonnement ${euro(cost)}`, values: cumulCost, color: ABOVE, dash: '6 4' },
                ]} />
              </Section>
              <Section title="Coût par séance" note={`Moyenne ${euro(costPer, 2)}`}>
                <Lines label="Coût par séance par année" labels={years} series={[
                  { name: 'Année', values: yearCost, color: ACCENT },
                  { name: 'Moyenne globale', values: years.map(() => costPer), color: 'var(--theme-text)', dash: '4 4' },
                ]} />
                <Deviations reference={`${euro(costPer, 2)} (au-dessus = plus cher)`} rows={years.map((y, i) => [y, yearCost[i] == null ? null : yearCost[i] - costPer])} format={(v) => signed(v, 2, ' €')} />
              </Section>
              {Number.isFinite(breakEven) && (
                <Section title={`${years[years.length - 1]} : abonnement rentabilisé ?`} note={`Seuil : ${num(breakEven, 1)} séances / mois`}>
                  <Columns data={last.filmsByMonth.map((m, i) => [MONTHS[i], m.count])} />
                  <p className="text-[12px] mt-2">{profitable} mois sur {lastMonths} atteignent le seuil.</p>
                </Section>
              )}
              <Fold title="Historique des tarifs" count={prices.length}>
                {currentPrices.map(([name, v]) => <p key={name} className="text-[12px] py-1">{name} (actuel) : <b>{v} €</b></p>)}
                {prices.map((e, i) => (
                  <div key={i} className="flex justify-between border-t py-2 text-[12px]" style={{ borderColor: RULE }}>
                    <span>{e.effectiveFrom.split('-').reverse().join('/')} · {e.type === 'ticket' ? 'Place' : 'Abonnement'}</span>
                    <b>{e.approximate ? '≈ ' : ''}{euro(e.amount, 2)}</b>
                  </div>
                ))}
              </Fold>
            </>
          )}
        </div>
      </main>
    </div>
  );
}