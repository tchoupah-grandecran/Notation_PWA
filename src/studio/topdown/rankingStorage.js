import { SLOTS } from './rankingData';

const keyFor = (year, list) => `studio:topdown:v1:${year}:${list}`;

export const emptyDraft = () => ({ slots: Array(SLOTS).fill(null), cta: 'Et toi, ton classement ?' });

export function loadDraft(year, list) {
  try {
    const saved = JSON.parse(localStorage.getItem(keyFor(year, list)));
    if (Array.isArray(saved?.slots)) return { ...emptyDraft(), ...saved };
  } catch { /* unreadable draft: start empty */ }
  return emptyDraft();
}

export function saveDraft(year, list, draft) {
  try {
    localStorage.setItem(keyFor(year, list), JSON.stringify({ ...draft, updatedAt: Date.now() }));
    return true;
  } catch {
    return false;
  }
}