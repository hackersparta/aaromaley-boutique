/*
 * Google Analytics 4 (G-2Y88PZ91NP) with the shop's e-commerce events.
 * Nothing loads or is sent until the visitor taps "OK" on the cookie notice (Analytics.tsx);
 * advertising storage stays denied. Page views come from GA4's enhanced measurement.
 */
import type { CartLine, Product } from './types';

const GA_ID = 'G-2Y88PZ91NP';
const CONSENT_KEY = 'aar_consent';
const PENDING_KEY = 'aar_ga_order';
const SENT_KEY = 'aar_ga_sent';

type Gtag = (...args: unknown[]) => void;
declare global { interface Window { dataLayer?: unknown[]; gtag?: Gtag } }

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

/** Send one GA4 event (in rupees). Does nothing without consent. */
export function track(event: string, params: Record<string, unknown>) {
  if (typeof window === 'undefined' || !consented()) return;
  startGA();
  window.gtag?.('event', event, { currency: 'INR', ...params });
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
    if (consented()) localStorage.setItem(SENT_KEY, JSON.stringify([...sent, orderId].slice(-20)));
  } catch { /* storage blocked */ }
}
