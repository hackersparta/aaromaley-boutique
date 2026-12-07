/*
 * Google Analytics 4 (G-2Y88PZ91NP) and Meta Pixel (1486259236780622) with the shop's e-commerce events.
 * Nothing loads or is sent until the visitor taps "OK" on the cookie notice (Analytics.tsx);
 * advertising storage stays denied. Page views come from GA4's enhanced measurement.
 */
import type { CartLine, Product } from './types';

const GA_ID = 'G-2Y88PZ91NP';
const META_PIXEL_ID = '1486259236780622';
const CONSENT_KEY = 'aar_consent';
/** Bumped when the cookie notice started covering Meta (ads). Older "yes" answers are asked again. */
export const CONSENT_VERSION = '2';
const CONSENT_V_KEY = 'aar_consent_v';
const PENDING_KEY = 'aar_ga_order';
const SENT_KEY = 'aar_ga_sent';

type Gtag = (...args: unknown[]) => void;
type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue?: unknown[][]; push?: unknown; loaded?: boolean; version?: string };
declare global { interface Window { dataLayer?: unknown[]; gtag?: Gtag; fbq?: Fbq; _fbq?: Fbq } }

export type GaItem = { item_id: string; item_name: string; item_category?: string; price: number; quantity: number };

export function consented(): boolean {
  try { return localStorage.getItem(CONSENT_KEY) === 'yes'; } catch { return false; }
}

let started = false;
/** Load gtag.js once. Call only after the visitor has said yes. */
export function startGA() {
  if (started || typeof window === 'undefined') return;
  started = true;
  const dl = (window.dataLayer = window.dataLayer || []);
  // gtag.js expects the real `arguments` object, not an array.
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    dl.push(arguments);
  };
  window.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
  window.gtag('js', new Date());
  window.gtag('config', GA_ID);
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
}

/** The visitor said yes to the current notice, which includes Meta (Facebook/Instagram ads measurement). */
export function adsConsented(): boolean {
  try { return consented() && localStorage.getItem(CONSENT_V_KEY) === CONSENT_VERSION; } catch { return false; }
}
export function saveConsentVersion() {
  try { localStorage.setItem(CONSENT_V_KEY, CONSENT_VERSION); } catch { /* storage blocked */ }
}

let metaStarted = false;
/** Load Meta's pixel once (no automatic page view; MetaPageViews sends one per page). Only after consent. */
export function startMeta() {
  if (metaStarted || typeof window === 'undefined' || !adsConsented()) return;
  metaStarted = true;
  if (!window.fbq) {
    const n: Fbq = function (...args: unknown[]) {
      if (n.callMethod) n.callMethod(...args); else n.queue!.push(args);
    };
    window.fbq = n; if (!window._fbq) window._fbq = n;
    n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
    const t = document.createElement('script');
    t.async = true;
    t.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(t);
  }
  window.fbq('init', META_PIXEL_ID);
}

/** One Meta page view (the site changes pages without reloading, so this is sent on every page change). */
export function metaPageView() {
  if (!adsConsented()) return;
  startMeta();
  window.fbq?.('track', 'PageView');
}

// GA4 event -> Meta standard event.
const META_EVENTS: Record<string, string> = { view_item: 'ViewContent', add_to_cart: 'AddToCart', begin_checkout: 'InitiateCheckout', purchase: 'Purchase', search: 'Search' };

function sendMeta(event: string, params: Record<string, unknown>) {
  const name = META_EVENTS[event];
  if (!name || !adsConsented()) return;
  startMeta();
  const items = (params.items as GaItem[] | undefined) ?? [];
  const data: Record<string, unknown> = { currency: 'INR' };
  if (typeof params.value === 'number') data.value = params.value;
  if (items.length) {
    data.content_type = 'product';
    data.content_ids = items.map(i => i.item_id);
    data.contents = items.map(i => ({ id: i.item_id, quantity: i.quantity, item_price: i.price }));
    data.num_items = items.reduce((n, i) => n + i.quantity, 0);
    if (items.length === 1) { data.content_name = items[0].item_name; if (items[0].item_category) data.content_category = items[0].item_category; }
  }
  if (typeof params.search_term === 'string') data.search_string = params.search_term;
  // The order number doubles as the event id, so a later server-side (Conversions API) copy counts once.
  const opts = typeof params.transaction_id === 'string' ? { eventID: `order-${params.transaction_id}` } : undefined;
  window.fbq?.('track', name, data, opts);
}

/** Send one shop event (in rupees) to GA4 and Meta. Does nothing without consent. */
export function track(event: string, params: Record<string, unknown>) {
  if (typeof window === 'undefined' || !consented()) return;
  startGA();
  window.gtag?.('event', event, { currency: 'INR', ...params });
  sendMeta(event, params);
}

export const productItem = (p: Product, quantity = 1): GaItem =>
  ({ item_id: p.sku || String(p.id), item_name: p.name, item_category: p.cat, price: p.price, quantity });

export const lineItem = (l: CartLine): GaItem =>
  ({ item_id: l.sku || String(l.productId), item_name: l.name, price: l.unitPrice, quantity: l.qty });

type Pending = { value: number; tax: number; shipping: number; coupon: string | null; items: GaItem[] };

/** Remember the order being placed, so the thank-you page can report it (also after Razorpay's redirect). */
export function rememberOrder(p: Pending) {
  try { sessionStorage.setItem(PENDING_KEY, JSON.stringify(p)); } catch { /* storage blocked */ }
}

/** Server copy of the Purchase for Meta's Conversions API (same-origin call, so ad blockers don't stop it). */
function sendMetaServerPurchase(orderId: string) {
  if (!adsConsented()) return;
  const cookie = (n: string) => document.cookie.split('; ').find(c => c.startsWith(n + '='))?.slice(n.length + 1) ?? '';
  fetch('/api/aaromaley/meta-purchase', {
    method: 'POST', keepalive: true,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ order: orderId, fbp: cookie('_fbp'), fbc: cookie('_fbc'), url: location.href.split('?')[0] }),
  }).catch(() => { /* best effort */ });
}

/** On the thank-you page: report the purchase once per order number. */
export function reportPurchase(orderId: string) {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    if (!raw) return;
    sessionStorage.removeItem(PENDING_KEY);
    const sent: string[] = JSON.parse(localStorage.getItem(SENT_KEY) ?? '[]');
    if (sent.includes(orderId)) return;
    const p: Pending = JSON.parse(raw);
    track('purchase', { transaction_id: orderId, value: p.value, tax: p.tax, shipping: p.shipping, ...(p.coupon ? { coupon: p.coupon } : {}), items: p.items });
    sendMetaServerPurchase(orderId);
    if (consented()) localStorage.setItem(SENT_KEY, JSON.stringify([...sent, orderId].slice(-20)));
  } catch { /* storage blocked */ }
}
