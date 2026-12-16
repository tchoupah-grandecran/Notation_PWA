import { SLOTS } from './rankingData';
const legacyKey = (year, list) => `studio:topdown:v1:${year}:${list}`;
const storageKey = (year, list) => `studio:topdown:v2:${year}:${list}`;
export const defaultCta = (list) => list === 'down' ? 'Et toi, ta plus grande déception ?' : 'Et toi, quel film a marqué ton année ?';
export const emptyDraft = (list = 'top') => ({ slots: [], cta: defaultCta(list) });
const normalized = (value, list) => ({
  slots: (Array.isArray(value?.slots) ? value.slots : []).filter(Boolean).slice(0, SLOTS).map((slot) => ({
    tmdbId: slot.tmdbId ? String(slot.tmdbId) : '', titleKey: String(slot.titleKey || ''), comment: String(slot.comment || '').slice(0, 180),
  })),
  cta: typeof value?.cta === 'string' ? value.cta.slice(0, 90) : defaultCta(list),
});
export function loadDraft(year, list) {
  try {
    const newer = JSON.parse(localStorage.getItem(storageKey(year, list)));
    if (Array.isArray(newer?.slots)) return normalized(newer, list);
    const legacy = JSON.parse(localStorage.getItem(legacyKey(year, list)));
    if (Array.isArray(legacy?.slots)) return normalized(legacy, list);
  } catch { /* corrupt or unavailable local storage */ }
  return emptyDraft(list);
}
export function saveDraft(year, list, draft) {
  try {
    localStorage.setItem(storageKey(year, list), JSON.stringify({ ...normalized(draft, list), updatedAt: Date.now(), version: 2 }));
    return true;
  } catch { return false; }
}
