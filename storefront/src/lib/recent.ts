const KEY = 'aar_recent';
const MAX = 12;

/** Ids of recently viewed products, newest first. Safe on the server and when storage is blocked. */
export function readRecent(): number[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is number => typeof x === 'number') : [];
  } catch { return []; }
}

/** Puts a product id at the front of the list (no duplicates, at most 12) and returns the new list. */
export function pushRecent(id: number): number[] {
  const next = [id, ...readRecent().filter(x => x !== id)].slice(0, MAX);
  try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage blocked: skip */ }
  return next;
}
