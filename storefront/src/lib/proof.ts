/**
 * Real-sales signals: "Only N left", "X sold in last 24 hours", "Someone in Chennai bought…".
 * Everything comes from the shop's real stock and orders (Aaromaley endpoints); nothing is invented.
 *
 * Owner preview: open any page once with ?preview=<AAROMALEY_PREVIEW_KEY> and this browser also counts test
 * orders (from the shop's own/test emails), so the messages can be checked before real sales arrive.
 * ?preview=off turns it off again.
 */
const KEY = 'aar_preview';

export function capturePreviewKey(): void {
  try {
    const u = new URL(window.location.href);
    const k = u.searchParams.get('preview');
    if (k === null) return;
    if (k === '' || k === 'off') localStorage.removeItem(KEY); else localStorage.setItem(KEY, k);
    u.searchParams.delete('preview');
    window.history.replaceState(window.history.state, '', u.pathname + u.search + u.hash);
  } catch { /* storage blocked */ }
}

function previewHeaders(): Record<string, string> {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('preview');
    // A ?preview= in the address wins ("off" or empty = public view), else the remembered key.
    const k = fromUrl !== null ? (fromUrl !== 'off' ? fromUrl : '') : localStorage.getItem(KEY);
    return k ? { 'X-Aaromaley-Preview': k } : {};
  } catch {
    return {};
  }
}

async function getJson<T>(url: string, fallback: T): Promise<T> {
  try {
    const r = await fetch(url, { headers: { Accept: 'application/json', ...previewHeaders() }, cache: 'no-store' });
    return r.ok ? ((await r.json()) as T) : fallback;
  } catch {
    return fallback;
  }
}

export type Stats = { left: number | null; sold24h: number };
export const productStats = (ids: number[]) =>
  getJson<Record<string, Stats>>(`/api/aaromaley/product-stats?ids=${ids.join(',')}`, {});

export type RecentBuy = { productId: number; name: string; city: string | null; minutesAgo: number };
export const recentBuys = () => getJson<RecentBuy[]>('/api/aaromaley/recent-buys', []);

export function ago(m: number): string {
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h > 1 ? 's' : ''} ago`;
  const d = Math.round(m / 1440);
  return `${d} day${d > 1 ? 's' : ''} ago`;
}
