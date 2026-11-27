/**
 * Instagram reels copied to our server every 30 minutes (Aaromaley InstagramSync).
 * productIds: products whose SKU is written in the reel's caption.
 */
export type Reel = {
  id: string;
  video: string | null;   // null when Instagram gave no video file (e.g. some licensed music); cover + Instagram link instead
  cover: string | null;
  caption: string;
  permalink: string | null;
  postedAt: string;
  productIds: number[];
};

export async function fetchReels(o: { product?: number; limit?: number } = {}): Promise<Reel[]> {
  const q = new URLSearchParams();
  if (o.product) q.set('product', String(o.product));
  if (o.limit) q.set('limit', String(o.limit));
  try {
    const r = await fetch(`/api/aaromaley/reels?${q}`, { headers: { Accept: 'application/json' } });
    return r.ok ? ((await r.json()) as Reel[]) : [];
  } catch {
    return [];
  }
}

/** Skip autoplay for shoppers who asked for less motion or less data. */
export function canAutoplay(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return !c?.saveData;
}
