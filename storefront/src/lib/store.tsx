'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import type { Cart, Product } from './types';
import { EMPTY_CART } from './types';
import { productItem, track } from './track';
import { takeOffer } from '@/components/aaromaley/HeroSlider';

export const RM = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Named destinations used across the UI → URL paths. */
export function pathFor(name: string, o: { cat?: string; slug?: string; id?: string; q?: string } = {}): string {
  // `q` is an optional query string (no leading "?"), used for deep-linked shop filters.
  if (o.q) return pathFor(name, { ...o, q: undefined }) + '?' + o.q;
  switch (name) {
    case 'home': return '/';
    case 'shop': return o.cat && o.cat !== 'All' ? `/shop/${o.cat.toLowerCase()}` : '/shop';
    case 'product': return `/product/${o.slug}`;
    case 'success': return `/order/${o.id ?? ''}`;
    case 'system': return '/style-guide';
    case 'notfound': return '/not-found';
    default: return '/' + name;
  }
}

/** Current route name from the URL (used for active states and the dark header). */
export function routeOf(pathname: string): string {
  if (pathname === '/') return 'home';
  const seg = pathname.split('/')[1];
  return ({ order: 'success', 'style-guide': 'system' } as Record<string, string>)[seg] ?? seg;
}

export const DARK_ROUTES = ['success', 'bridal'];

type GoOpts = { cat?: string; slug?: string; id?: string; q?: string };
type Placed = { orderId: string; total: number; items: { name: string; qty: number; lineTotal: number; image: string | null }[]; pay: string } | null;

function useStoreValue(products: Product[]) {
  const router = useRouter();
  const pathname = usePathname();
  const route = routeOf(pathname);
  const [cart, setCart] = useState<Cart>(EMPTY_CART);
  const [cartReady, setCartReady] = useState(false); // false until the bag has loaded once
  const [busy, setBusy] = useState(false);
  const [wish, setWish] = useState<number[]>([]);
  const [overlay, setOverlay] = useState<string | null>(null);
  const [curtain, setCurtain] = useState(0);
  const [bagBump, setBagBump] = useState(0);
  const [placed, setPlacedState] = useState<Placed>(null);
  const timers = useRef<number[]>([]);

  const byId = useCallback((id: number) => products.find(p => p.id === id), [products]);
  const bySlug = useCallback((slug: string) => products.find(p => p.slug === slug), [products]);

  // initial bag + wishlist + last order
  useEffect(() => {
    fetch('/api/bag').then(r => r.json()).then(c => { if (!c.error) setCart(c); }).catch(() => {}).finally(() => setCartReady(true));
    try {
      setWish(JSON.parse(localStorage.getItem('aar_wish') ?? '[]'));
      setPlacedState(JSON.parse(sessionStorage.getItem('aar_placed') ?? 'null'));
    } catch { /* storage blocked */ }
  }, []);
  useEffect(() => { try { localStorage.setItem('aar_wish', JSON.stringify(wish)); } catch { /* ignore */ } }, [wish]);
  useEffect(() => { setOverlay(null); }, [pathname]);

  const setPlaced = (p: Placed) => { setPlacedState(p); try { sessionStorage.setItem('aar_placed', JSON.stringify(p)); } catch { /* ignore */ } };

  function go(name: string, o: GoOpts = {}) {
    if (['cart', 'search', 'size', 'menu'].includes(name)) { setOverlay(name); return; }
    setOverlay(null);
    const href = pathFor(name, o);
    if (href === pathname + window.location.search) { window.scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' }); return; }
    if (RM) { router.push(href); return; }
    router.prefetch(href);
    timers.current.forEach(clearTimeout);
    setCurtain(c => c + 1);
    timers.current = [
      // The arch covers the screen at ~46% of its 0.62s run; the next page starts loading then.
      window.setTimeout(() => { router.push(href); window.scrollTo(0, 0); }, 290),
      window.setTimeout(() => setCurtain(0), 660),
    ];
  }

  const openProduct = (p: Product) => go('product', { slug: p.slug });

  async function bag(body: Record<string, unknown>): Promise<Cart | null> {
    setBusy(true);
    try {
      const r = await fetch('/api/bag', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json();
      if (j.error) { toast(j.error); return null; }
      setCart(j);
      return j;
    } catch {
      toast('The store is unavailable right now. Please try again.');
      return null;
    } finally { setBusy(false); }
  }

  function flyToBag(p: Product, from?: Element | null) {
    const bagEl = document.getElementById('bagBtn')?.getBoundingClientRect();
    if (RM || !from || !bagEl) return Promise.resolve();
    const r = from.getBoundingClientRect();
    const f = document.createElement('div');
    f.className = 'fly';
    f.innerHTML = p.images[0] ? `<img src="${p.images[0]}" alt="" style="width:100%;height:100%;object-fit:cover">` : `<div class="sw v0" style="--c1:${p.c1};--c2:${p.c2};--z:${p.z}"></div>`;
    document.body.appendChild(f);
    const x0 = r.left + r.width / 2 - 35, y0 = r.top + r.height / 2 - 45;
    const dx = bagEl.left + bagEl.width / 2 - 35 - x0, dy = bagEl.top + bagEl.height / 2 - 45 - y0;
    f.style.left = x0 + 'px'; f.style.top = y0 + 'px';
    const a = f.animate([
      { transform: 'translate(0,0) scale(1) rotate(0deg)' },
      { transform: `translate(${dx * 0.45}px,${dy * 0.45 - 140}px) scale(.75) rotate(-10deg)`, offset: 0.45 },
      { transform: `translate(${dx}px,${dy}px) scale(.18) rotate(-4deg)`, opacity: 0.7 },
    ], { duration: 760, easing: 'cubic-bezier(.6,.05,.3,1)' });
    return new Promise<void>(res => { a.onfinish = () => { f.remove(); res(); }; });
  }

  async function addToCart(p: Product, from?: Element | null, quantity = 1) {
    if (!p.inStock) { toast('This piece is sold out right now.'); return false; }
    const [c] = await Promise.all([bag({ action: 'add', productId: p.id, quantity }), flyToBag(p, from)]);
    if (!c) return false;
    track('add_to_cart', { value: p.price * quantity, items: [productItem(p, quantity)] });
    const offer = takeOffer();
    if (offer && !c.coupon && !c.discount) {
      try {
        const r = await fetch('/api/bag', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'coupon', code: offer }) });
        const j = await r.json();
        if (!j.error) { setCart(j); toast('Launch offer applied', { description: `${offer}: 10% off your first order` }); }
      } catch { /* the shopper can still apply it in the bag */ }
    }
    setBagBump(b => b + 1);
    toast('Added to bag', { description: p.name, action: { label: 'View bag', onClick: () => setOverlay('cart') } });
    return true;
  }

  function toggleWish(id: number, btn?: HTMLElement | null) {
    const on = !wish.includes(id);
    setWish(w => (on ? [...w, id] : w.filter(x => x !== id)));
    if (on && btn && !RM) {
      btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop');
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4, d = document.createElement('span');
        d.className = 'burst';
        d.style.background = k % 2 ? 'var(--gold)' : 'var(--blush)';
        d.style.setProperty('--x', Math.cos(ang) * 30 + 'px');
        d.style.setProperty('--y', Math.sin(ang) * 30 + 'px');
        btn.appendChild(d);
        setTimeout(() => d.remove(), 700);
      }
    }
    toast(on ? 'Saved to wishlist' : 'Removed from wishlist');
  }

  return {
    products, byId, bySlug, route, pathname,
    cart, setCart, cartReady, busy, bag, addToCart,
    wish, toggleWish,
    overlay, setOverlay, curtain, bagBump,
    placed, setPlaced,
    go, openProduct,
  };
}

export type Store = ReturnType<typeof useStoreValue>;
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ products, children }: { products: Product[]; children: ReactNode }) {
  const value = useStoreValue(products);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore outside StoreProvider');
  return v;
}

export function useProducts() {
  const { products } = useStore();
  return useMemo(() => products, [products]);
}
