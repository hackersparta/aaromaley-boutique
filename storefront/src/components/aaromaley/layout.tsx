'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { COD_FEE, fabricGroups, fmt, FREE_SHIPPING_FROM, MULTI_BUY, multiBuyTier, OCCASIONS, ONLINE_DISCOUNT, PRICE_BANDS, topPiece } from '@/lib/format';
import { ago, recentBuys, type RecentBuy } from '@/lib/proof';
import { DARK_ROUTES, pathFor, RM, useStore } from '@/lib/store';
import type { Product } from '@/lib/types';
import { AMark, Go, Icon, Logo, ProductImage } from './brand';

/** Digits only, with country code (e.g. 919876543210). Empty hides every WhatsApp link. */
const WA = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '').replace(/\D/g, '');
const waLink = (text: string) => `https://wa.me/${WA}?text=${encodeURIComponent(text)}`;

type MenuLink = { label: string; to: string; cat?: string; q?: string; n?: number; all?: boolean };
type MenuCol = { h: string; links: MenuLink[] };
type NavItem = { key: string; label: string; to: string; cat?: string; q?: string; badge?: string; cols?: MenuCol[]; feature?: Product };

/** Desktop dropdown panel: link columns with piece counts, and one photo tile. */
function MegaPanel({ id, cols, feature, onNavigate }: { id: string; cols: MenuCol[]; feature?: Product; onNavigate: () => void }) {
  return (
    <div className="mm-panel" id={id}>
      <div className="wrap"><div className="mm-in">
        {cols.map(c => (
          <div className="mm-col" key={c.h}>
            <p className="mm-h">{c.h}</p>
            <ul>{c.links.map(l => (
              <li key={l.label}><Go to={l.to} cat={l.cat} q={l.q} onNavigate={onNavigate} className={l.all ? 'mm-all' : undefined}>{l.label}{l.n !== undefined && <span>{l.n}</span>}</Go></li>
            ))}</ul>
          </div>
        ))}
        {feature && <Go to="product" slug={feature.slug} className="mm-feature" onNavigate={onNavigate}>
          <span className="mm-ph"><ProductImage p={feature} /></span>
          <span className="mm-ft"><b>{feature.name}</b><span>{fmt(feature.price)}</span></span>
        </Go>}
      </div></div>
    </div>
  );
}

/** The five header items: three dropdowns built from the live catalogue, Bestsellers and Bridal. */
function useNav(): NavItem[] {
  const { products } = useStore();
  return useMemo(() => {
    const catN = (c: string) => products.filter(p => p.cat === c).length;
    const occN = (o: string) => products.filter(p => p.occ.includes(o)).length;
    const cats: [string, string][] = [['Sarees', 'Sarees'], ['Lehengas', 'Lehengas'], ['Kurtis and sets', 'Kurtis'], ['Co-ords', 'Co-ords'], ['Jewellery', 'Jewellery']];
    const fabrics = fabricGroups(products);
    const bands = PRICE_BANDS.map(m => ({ m, n: products.filter(p => p.price <= m).length })).filter(b => b.n > 0);
    return [
      { key: 'cat', label: 'Shop by category', to: 'shop', cat: 'All', feature: topPiece(products.filter(p => p.cat === 'Lehengas')), cols: [
        { h: 'Category', links: [...cats.map(([label, cat]) => ({ label, to: 'shop', cat, n: catN(cat) })).filter(l => l.n > 0),
          { label: `Shop all ${products.length} pieces`, to: 'shop', cat: 'All', all: true }] },
        { h: 'Occasion', links: OCCASIONS.map(o => ({ label: o, to: 'shop', cat: 'All', q: `occasion=${o}`, n: occN(o) })).filter(l => l.n > 0) },
      ] },
      { key: 'best', label: 'Bestsellers', to: 'shop', cat: 'All', q: 'sort=pop', badge: 'New' },
      { key: 'fab', label: 'Shop by fabric', to: 'shop', cat: 'Sarees', feature: topPiece(fabrics[0]?.items ?? []), cols: [
        { h: 'Fabric', links: fabrics.map(g => ({ label: g.label, to: 'shop', cat: 'All', q: g.q, n: g.n })) },
      ] },
      { key: 'price', label: 'Shop by price', to: 'shop', cat: 'All', q: 'sort=low', feature: topPiece(products.filter(p => p.price <= (PRICE_BANDS[1] ?? 4999))), cols: [
        { h: 'Price', links: bands.map(b => ({ label: `Under ${fmt(b.m)}`, to: 'shop', cat: 'All', q: `max=${b.m}`, n: b.n })) },
        { h: 'Sort', links: [{ label: 'Price: low to high', to: 'shop', cat: 'All', q: 'sort=low' }, { label: 'Price: high to low', to: 'shop', cat: 'All', q: 'sort=high' }, { label: 'Newest first', to: 'shop', cat: 'All', q: 'sort=new' }] },
      ] },
      { key: 'bridal', label: 'Bridal', to: 'bridal' },
    ];
  }, [products]);
}

export function Header() {
  const { route, pathname, cart, wish, setOverlay, bagBump } = useStore();
  const nav = useNav();
  const [scrolled, setScrolled] = useState(false);
  const [mega, setMega] = useState<string | null>(null);
  const closeT = useRef(0);
  const escaped = useRef(false);
  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 8);
    f(); window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, []);
  useEffect(() => { setMega(null); }, [pathname]);
  // Escape also closes a panel opened by the pointer, wherever focus is.
  useEffect(() => {
    if (!mega) return;
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') setMega(null); };
    document.addEventListener('keydown', f);
    return () => document.removeEventListener('keydown', f);
  }, [mega]);
  const openMega = (c: string) => { window.clearTimeout(closeT.current); setMega(c); };
  // A short delay lets the pointer travel from the link down into the panel.
  const closeMega = () => { window.clearTimeout(closeT.current); closeT.current = window.setTimeout(() => setMega(null), 160); };
  const dark = DARK_ROUTES.includes(route);
  // Checkout is enclosed: just the logo and a way back to the bag, so nothing pulls shoppers away mid-purchase.
  if (route === 'checkout') return (
    <header className="hdr hdr-checkout">
      <div className="wrap hdr-in">
        <div className="hdr-l"><button className="link sm" onClick={() => setOverlay('cart')}>Back to bag</button></div>
        <Logo />
        <div className="hdr-r"><span className="secure-note"><Icon n="lock" s={16} /> Secure checkout</span></div>
      </div>
    </header>
  );
  return (<>
    <header className={`hdr ${dark ? 'dark' : ''} ${scrolled ? 'scrolled' : ''}`}>
      <div className="wrap hdr-in">
        <div className="hdr-l">
          <button className="ib only-narrow" aria-label="Open menu" onClick={() => setOverlay('menu')}><Icon n="menu" /></button>
          <Logo />
        </div>
        <nav className="hdr-nav only-wide" aria-label="Main">
          {nav.map(it => {
            const on = it.key === 'bridal' ? route === 'bridal' : false;
            const label = <>{it.label}{it.badge && <span className="nav-badge">{it.badge}</span>}{it.cols && <Icon n="down" s={14} className="nav-chev" />}</>;
            if (!it.cols) return <Go key={it.key} to={it.to} cat={it.cat} q={it.q} className={`nav-pill ${on ? 'on' : ''}`}>{label}</Go>;
            const id = `mm-${it.key}`;
            return (
              <div key={it.key} className="mm" onMouseEnter={() => openMega(it.key)} onMouseLeave={closeMega}
                onFocus={() => { if (escaped.current) { escaped.current = false; return; } openMega(it.key); }}
                onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) { escaped.current = false; closeMega(); } }}
                onKeyDown={e => {
                  if (e.key !== 'Escape' || mega !== it.key) return;
                  window.clearTimeout(closeT.current); setMega(null);
                  escaped.current = true; e.currentTarget.querySelector<HTMLElement>('a')?.focus();
                }}>
                <Go to={it.to} cat={it.cat} q={it.q} className="nav-pill" expanded={mega === it.key} controls={id}>{label}</Go>
                {mega === it.key && <MegaPanel id={id} cols={it.cols} feature={it.feature} onNavigate={() => setMega(null)} />}
              </div>
            );
          })}
        </nav>
        <div className="hdr-r">
          <button className="search-pill only-d" onClick={() => setOverlay('search')}><Icon n="search" s={18} /><span>Search sarees, fabrics…</span></button>
          <Go to="account" className="ib only-d" ariaLabel="Account"><Icon n="user" /></Go>
          <Go to="wishlist" className="ib only-d" ariaLabel="Wishlist"><Icon n="heart" />{wish.length > 0 && <span className="badge">{wish.length}</span>}</Go>
          <button className="ib" id="bagBtn" aria-label={`Open bag, ${cart.count} items`} onClick={() => setOverlay('cart')}>
            <Icon n="bag" />{cart.count > 0 && <span key={bagBump} className={`badge ${bagBump && !RM ? 'bump' : ''}`}>{cart.count}</span>}
          </button>
        </div>
      </div>
    </header>
    {/* Phones: an always-visible search field under the header; it opens the search sheet. */}
    <div className="m-search wrap"><button className="search-pill" onClick={() => setOverlay('search')}><Icon n="search" s={18} /><span>Search sarees, lehengas, fabrics…</span></button></div>
  </>);
}

/**
 * Phones: a tab bar docked to the bottom edge. Hidden on product pages (they have their own buy bar) and on
 * checkout; while it shows, the page gets matching bottom padding (see .tabbar in globals.css).
 */
export function TabBar() {
  const { route, cart, wish, setOverlay } = useStore();
  if (route === 'product' || route === 'checkout') return null;
  return (
    <nav className="tabbar" aria-label="Quick links">
      <button onClick={() => setOverlay('menu')}><Icon n="menu" /><span>Menu</span></button>
      <Go to="wishlist" className={route === 'wishlist' ? 'on' : ''}><span className="tb-ic"><Icon n="heart" />{wish.length > 0 && <span className="badge">{wish.length}</span>}</span><span>Wishlist</span></Go>
      <button onClick={() => setOverlay('search')}><Icon n="search" /><span>Search</span></button>
      <Go to="account" className={route === 'account' || route === 'login' ? 'on' : ''}><Icon n="user" /><span>Account</span></Go>
      <button onClick={() => setOverlay('cart')} aria-label={`Bag, ${cart.count} items`}><span className="tb-ic"><Icon n="bag" />{cart.count > 0 && <span className="badge">{cart.count}</span>}</span><span>Bag</span></button>
    </nav>
  );
}

// Footer links to useful shop filters, for shoppers and for search engines. Fabric names match the catalogue.
const POPULAR: [label: string, cat: string, q: string][] = [
  ['Kanchipuram silk sarees', 'Sarees', 'fabric=Kanchipuram%20silk'], ['Banarasi sarees', 'Sarees', 'fabric=Banarasi%20silk,Banarasi%20georgette'],
  ['Wedding lehengas', 'Lehengas', 'occasion=Wedding'], [`Party wear under ${fmt(4999)}`, 'All', 'occasion=Party&max=4999'],
  [`Sarees under ${fmt(2999)}`, 'Sarees', 'max=2999'], ['Everyday cotton sarees', 'Sarees', 'fabric=Handloom%20cotton,Kota%20doria%20cotton'],
  ['Festive kurta sets', 'Kurtis', 'occasion=Festive'], ['Everyday co-ords', 'Co-ords', 'occasion=Everyday'],
  ['Wedding jewellery', 'Jewellery', 'occasion=Wedding'], ['New arrivals', 'All', 'sort=new'],
];

/** Floating WhatsApp chat about the current page. Hidden without a number, and on checkout. */
export function WhatsAppFab() {
  const { route, pathname, bySlug } = useStore();
  if (!WA || route === 'checkout') return null;
  const p = route === 'product' ? bySlug(decodeURIComponent(pathname.split('/')[2] ?? '')) : undefined;
  const text = (url: string) => p ? `Hi Aaromaley, I have a question about the ${p.name}: ${url}` : `Hi Aaromaley, I have a question about this page: ${url}`;
  return (
    // The href is completed on click so it carries the full address, filters included.
    <a className="wa-fab" href={waLink(text(pathname))} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp"
      onClick={e => { e.currentTarget.href = waLink(text(window.location.href)); }}>
      <Icon n="wa" s={28} />
    </a>
  );
}

export function Footer() {
  const { route, setOverlay } = useStore();
  const [contact, setContact] = useState('');
  if (route === 'checkout') return null;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!contact.trim()) { toast('Add your WhatsApp number or email first'); return; }
    try {
      const r = await fetch('/api/aaromaley/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ contact }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { toast(j.error ?? 'Couldn’t sign you up right now. Please try again.'); return; }
      toast('You’re in the Aaromaley circle'); setContact('');
    } catch { toast('Couldn’t sign you up right now. Please try again.'); }
  };
  return (
    <footer className="foot">
      <div className="wrap"><div className="foot-card">
        <div className="foot-grid">
          <div className="foot-brand">
            <Logo />
            <p className="foot-tag">Wear elegance. Live grace.</p>
            <p className="news-t">New weaves first, and 10% off your first order.</p>
            <form className="news" onSubmit={submit}>
              <label htmlFor="newsIn" className="sr-only">WhatsApp number or email</label>
              <input id="newsIn" placeholder="WhatsApp number or email" value={contact} onChange={e => setContact(e.target.value)} />
              <button className="btn btn-wine btn-sm" type="submit">Join</button>
            </form>
            <p className="foot-addr">Office: No. 3/85, Valluvar Salai, Ramapuram, Chennai – 600089, Tamil Nadu<br />Dispatch and returns: No. 17, Kurunji Nagar, Roja Street, Mugalivakkam, Kanchipuram – 600116, Tamil Nadu<br />Monday to Saturday, 10 AM to 7 PM IST</p>
            <div className="social">
              <a aria-label="Aaromaley on Instagram" href="https://www.instagram.com/aaromaleyboutique/" target="_blank" rel="noopener noreferrer"><Icon n="insta" s={16} /></a>
              <a aria-label="Aaromaley on Facebook" href="https://www.facebook.com/profile.php?id=61594547927369" target="_blank" rel="noopener noreferrer"><Icon n="fb" s={16} /></a>
              {/* YouTube: add an <a> like the two above once the channel link is ready. */}
              {WA ? <a aria-label="WhatsApp" href={waLink('Hi Aaromaley, I have a question.')} target="_blank" rel="noopener noreferrer"><Icon n="wa" s={16} /></a>
                : <button aria-label="WhatsApp" onClick={() => toast('WhatsApp support number goes here.')}><Icon n="wa" s={16} /></button>}
            </div>
          </div>
          <div><h4>Shop</h4><ul>
            <li><Go to="shop" cat="All">New in</Go></li><li><Go to="shop" cat="Sarees">Sarees</Go></li><li><Go to="bridal">Bridal</Go></li>
            <li><Go to="shop" cat="Kurtis">Kurtis and sets</Go></li><li><Go to="shop" cat="Jewellery">Jewellery</Go></li></ul></div>
          <div><h4>Help</h4><ul>
            <li><Go to="track">Track order</Go></li><li><Go to="refund-policy">Returns and exchange</Go></li>
            <li><button onClick={() => setOverlay('size')}>Size guide</button></li><li><Go to="contact-us">Contact us</Go></li><li><Go to="account">My account</Go></li></ul></div>
          <div><h4>Policies</h4><ul>
            {([['Privacy policy', 'privacy-policy'], ['Terms of use', 'terms-of-use'], ['Refund and return policy', 'refund-policy'], ['Shipping policy', 'shipping-policy'], ['Grievance officer', 'grievance-officer']] as const).map(([l, to]) => <li key={l}><Go to={to}>{l}</Go></li>)}</ul></div>
        </div>
        <nav className="pop-s" aria-label="Popular searches">
          <h4>Popular searches</h4>
          <ul>{POPULAR.map(([l, cat, q]) => <li key={l}><Go to="shop" cat={cat} q={q}>{l}</Go></li>)}</ul>
        </nav>
      </div>
        <div className="foot-bottom">
          <span>© 2026 Aaromaley Boutique · Chennai, Tamil Nadu · +91 6380 195879 · <a href="mailto:support@aaromaleyboutique.com">support@aaromaleyboutique.com</a></span>
          <span className="pay">{['UPI', 'Visa', 'Mastercard', 'RuPay', 'Net banking', 'COD'].map(x => <span key={x}>{x}</span>)}</span>
        </div>
      </div>
    </footer>
  );
}

export function Curtain() {
  const { curtain } = useStore();
  return (
    <div className={`curtain ${curtain ? 'run' : ''}`} key={curtain} aria-hidden="true">
      <div className="arch"><span><AMark className="cm" />AAROMALEY</span></div>
    </div>
  );
}

/* ---------------- overlays (shadcn Sheet / Dialog) ---------------- */

const CART_PAIRS: Record<string, string[]> = { Sarees: ['Jewellery'], Lehengas: ['Jewellery'], Kurtis: ['Jewellery', 'Co-ords'], 'Co-ords': ['Kurtis', 'Jewellery'], Jewellery: ['Sarees', 'Lehengas'] };

/** Small "% offer" seal used on the multi-buy milestones (shape after Lucide's badge-percent, ISC licence). */
const OfferBadge = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z" />
    <path d="m15 9-6 6M9 9h.01M15 15h.01" />
  </svg>
);

/** Multi-buy progress: "Add 1 more piece to save 5%" → "5% off applied · add 1 more for 10%" → "10% off applied". */
function MultiBuyBar({ qty, coupon }: { qty: number; coupon: string | null }) {
  if (!qty) return null;
  const top = MULTI_BUY[MULTI_BUY.length - 1];
  const tier = multiBuyTier(qty);
  const next = MULTI_BUY.find(t => qty < t.qty);
  if (coupon) {
    return tier ? <p className="sm muted mb-note">{coupon} is applied, which saves the same or more than the {tier.pct}% multi-buy offer. Offers don’t combine.</p> : null;
  }
  const more = (t: { qty: number; pct: number }) => `Add ${t.qty - qty} more piece${t.qty - qty > 1 ? 's' : ''}`;
  const msg = !tier ? `${more(next!)} to save ${next!.pct}%`
    : next ? `${tier.pct}% off applied · ${more(next).toLowerCase()} for ${next.pct}% off`
    : `${tier.pct}% multi-buy discount applied`;
  return (
    <div className="mb-bar">
      <p className="mb-msg" style={{ color: tier ? 'var(--ok)' : 'var(--ink)' }}>{msg}</p>
      <div className="mb-track" aria-hidden="true">
        <div className="mb-rail">
          <i style={{ width: Math.min(100, (qty / top.qty) * 100) + '%' }} />
          {MULTI_BUY.map(t => {
            const on = qty >= t.qty;
            return (
              <div key={t.qty} className={`mb-stop ${on ? 'on' : ''}`} style={{ left: `${(t.qty / top.qty) * 100}%` }}>
                <span className="mb-top">{t.qty}{t === top ? '+' : ''} pieces</span>
                <span className="mb-dot">{on ? <Icon n="check" s={15} /> : <OfferBadge />}</span>
                <span className="mb-bot">Save {t.pct}%</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function CartSheet() {
  const { overlay, setOverlay, cart, bag, busy, go, byId, products, addToCart } = useStore();
  const [code, setCode] = useState('');
  const [offers, setOffers] = useState(false);
  const [sugAdding, setSugAdding] = useState<string | null>(null);
  const suggestions = useMemo(() => {
    if (!cart.lines.length) return [] as Product[];
    const inBag = new Set(cart.lines.map(l => l.productId));
    const bagCats = new Set(cart.lines.map(l => byId(l.productId)?.cat).filter((c): c is Product['cat'] => !!c));
    const want = new Set<string>();
    bagCats.forEach(c => (CART_PAIRS[c] ?? []).forEach(x => want.add(x)));
    const pool = products.filter(x => x.inStock && x.images.length && !inBag.has(x.id));
    const first = pool.filter(x => want.has(x.cat));
    const rest = pool.filter(x => !want.has(x.cat)).sort((a, b) => Number(b.mrp > 0) - Number(a.mrp > 0));
    return [...first, ...rest].slice(0, 4);
  }, [cart.lines, products, byId]);
  const addSuggestion = async (x: Product) => { setSugAdding(String(x.id)); await addToCart(x, null, 1); setSugAdding(null); };
  const open = overlay === 'cart';
  const left = FREE_SHIPPING_FROM - cart.subtotal;
  // The "Added to bag" toast would sit over the checkout button; the open bag already says it.
  useEffect(() => { if (open) toast.dismiss(); }, [open]);
  const apply = async (e: FormEvent) => {
    e.preventDefault();
    // Empty box: apply the first-order code we suggest just below it.
    const c = await bag({ action: 'coupon', code: code.trim() || 'AAROMALEY10' });
    if (c) { toast(`${c.coupon} applied`); setCode(''); }
  };
  const applyOffer = async () => {
    const c = await bag({ action: 'coupon', code: 'AAROMALEY10' });
    if (c) toast(`${c.coupon} applied`);
  };
  return (
    <Sheet open={open} onOpenChange={o => setOverlay(o ? 'cart' : null)}>
      <SheetContent side="right" className="drawer-panel w-full sm:max-w-[440px] p-0 gap-0 flex flex-col">
        <SheetHeader className="p-head text-left">
          <SheetTitle className="p-title">Your bag {cart.count > 0 && <span>({cart.count} {cart.count > 1 ? 'items' : 'item'})</span>}</SheetTitle>
          <SheetDescription className="sr-only">Items in your bag and the order total</SheetDescription>
        </SheetHeader>
        {!cart.lines.length ? (
          <div className="p-body empty-bag">
            <div className="arch-thumb"><AMark style={{ width: '100%', height: '100%', background: 'var(--wine)' }} /></div>
            <h3 className="h3">Your bag is empty</h3><p className="muted">Pieces you add will wait here for 30 days.</p>
            <button className="btn btn-wine" onClick={() => go('shop', { cat: 'All' })}>Explore the collection</button>
          </div>
        ) : (<>
          <div className="p-body" aria-busy={busy}>
            <div><p className="sm" style={{ fontWeight: 600, color: left > 0 ? 'var(--ink)' : 'var(--ok)' }}>{left > 0 ? `Add ${fmt(left)} more for free shipping` : 'You’ve unlocked free shipping'}</p>
              <div className="meter"><i style={{ width: Math.min(100, cart.subtotal / FREE_SHIPPING_FROM * 100) + '%' }} /></div></div>
            <MultiBuyBar qty={cart.lines.reduce((n, l) => n + l.qty, 0)} coupon={cart.coupon} />
            {cart.lines.map((l, k) => {
              const p = byId(l.productId);
              return (
                <div className="ci" key={l.itemId} style={{ ['--i' as string]: k }}>
                  <a className="th" href={pathFor('product', { slug: l.slug })} onClick={e => { e.preventDefault(); go('product', { slug: l.slug }); }}>
                    {p ? <ProductImage p={p} /> : l.image && <img className="pimg" src={l.image} alt="" />}
                  </a>
                  <div style={{ display: 'grid', gap: 6, minWidth: 0 }}>
                    <h3>{l.name}</h3>
                    <p className="muted sm">{l.sku} · {fmt(l.unitPrice)} each</p>
                    <div className="price">{fmt(l.lineTotal)}</div>
                    <div className="row between">
                      <div className="qty">
                        <button aria-label="Decrease quantity" disabled={busy || l.qty <= 1} onClick={() => bag({ action: 'update', itemId: l.itemId, quantity: l.qty - 1 })}><Icon n="minus" s={16} /></button>
                        <span>{l.qty}</span>
                        <button aria-label="Increase quantity" disabled={busy} onClick={() => bag({ action: 'update', itemId: l.itemId, quantity: l.qty + 1 })}><Icon n="plus" s={16} /></button>
                      </div>
                      <button className="link sm" style={{ color: 'var(--muted)', fontWeight: 500 }} disabled={busy} onClick={() => bag({ action: 'remove', itemId: l.itemId })}>Remove</button>
                    </div>
                  </div>
                </div>
              );
            })}
            {suggestions.length > 0 && <div className="ymal">
              <h4 className="lbl"><span>You may also love</span></h4>
              <div className="ymal-row" role="list">
                {suggestions.map(x => (
                  <div className="ymal-card" role="listitem" key={x.id}>
                    <Go to="product" slug={x.slug} className="ymal-th" ariaLabel={x.name}><ProductImage p={x} /></Go>
                    <Go to="product" slug={x.slug} className="ymal-n">{x.name}</Go>
                    <span className="ymal-p">{fmt(x.price)}{x.mrp > 0 && <s>{fmt(x.mrp)}</s>}</span>
                    <button className="btn btn-line btn-sm" disabled={busy || sugAdding !== null} onClick={() => addSuggestion(x)} aria-label={`Add ${x.name} to bag`}>+ Add</button>
                  </div>
                ))}
              </div>
            </div>}
            {cart.coupon ? (
              <div className="row between coupon-ok"><span className="row sm"><Icon n="tag" s={18} /><span><b>{cart.coupon} applied</b><br /><span className="ok-t">You save {fmt(cart.discount)}</span></span></span>
                <button className="link sm" disabled={busy} onClick={() => bag({ action: 'uncoupon' })}>Remove</button></div>
            ) : (<>
              <form className="coupon" onSubmit={apply}><label htmlFor="cpn" className="sr-only">Coupon code</label>
                <Input id="cpn" placeholder="Coupon code" value={code} onChange={e => setCode(e.target.value)} />
                <button className="btn btn-line btn-sm" style={{ height: 40 }} disabled={busy}>Apply</button></form>
              <p className="sm muted" style={{ marginTop: -8 }}>New here? <button className="link sm" onClick={() => setCode('AAROMALEY10')}>AAROMALEY10</button> takes 10% off your first order</p>
              <button type="button" className="link sm offers-tg" aria-expanded={offers} aria-controls="offers-list" onClick={() => setOffers(v => !v)}>
                <Icon n="tag" s={16} />View all offers</button>
              {offers && <ul className="offers" id="offers-list">
                <li><div><b>AAROMALEY10</b> — 10% off your first order</div>
                  <button type="button" className="btn btn-line btn-sm" disabled={busy} onClick={applyOffer}>Apply</button></li>
                <li><div><b>Pay online and save {fmt(ONLINE_DISCOUNT)}</b><span className="muted sm">Taken off automatically when you choose UPI, card or net banking.</span></div></li>
                <li><div><b>Buy 2, save {MULTI_BUY[0].pct}% · Buy 3 or more, save {MULTI_BUY[1].pct}%</b><span className="muted sm">Applied automatically. Not combined with AAROMALEY10; you get whichever saves more.</span></div></li>
                <li><div><b>Free shipping above {fmt(FREE_SHIPPING_FROM)}</b><span className="muted sm">Applied automatically.</span></div></li>
              </ul>}
            </>)}
          </div>
          <div className="p-foot">
            <div className="sumr"><span className="muted">Subtotal</span><span>{fmt(cart.subtotal)}</span></div>
            {cart.discount > 0 && <div className="sumr g"><span className="muted">Discount</span><span>− {fmt(cart.discount)}</span></div>}
            <div className="sumr g"><span className="muted">Shipping</span><span>{left > 0 ? 'Calculated at checkout' : 'FREE'}</span></div>
            <div className="sumr total"><span>Total <small className="muted" style={{ fontWeight: 400 }}>incl. GST</small></span><span>{fmt(cart.subtotal - cart.discount)}</span></div>
            <p className="sm muted" style={{ textAlign: 'center' }}>Pay online and save {fmt(ONLINE_DISCOUNT)} · Cash on delivery adds {fmt(COD_FEE)}</p>
            <button className="btn btn-wine btn-block" onClick={() => go('checkout')}>Checkout securely</button>
            <p className="secure"><Icon n="shield" s={14} /> Cash on delivery available across India</p>
          </div>
        </>)}
      </SheetContent>
    </Sheet>
  );
}

export function SearchSheet() {
  const { overlay, setOverlay, products, go } = useStore();
  const [q, setQ] = useState('');
  const res = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? products.filter(p => (p.name + ' ' + p.fab + ' ' + p.cat + ' ' + p.occ.join(' ')).toLowerCase().includes(s)) : products.slice(0, 6);
  }, [q, products]);
  return (
    <Sheet open={overlay === 'search'} onOpenChange={o => setOverlay(o ? 'search' : null)}>
      <SheetContent side="top" className="search-panel p-0">
        <div className="wrap" style={{ paddingBlock: '20px 28px', display: 'grid', gap: 18, maxHeight: '88vh', overflow: 'auto' }}>
          <SheetHeader className="sr-only"><SheetTitle>Search</SheetTitle><SheetDescription>Search the Aaromaley collection</SheetDescription></SheetHeader>
          <div className="search-in"><Icon n="search" s={26} /><label htmlFor="q" className="sr-only">Search</label>
            <input id="q" autoFocus placeholder="Search sarees, lehengas, fabrics…" autoComplete="off" enterKeyHint="search" value={q} onChange={e => setQ(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && q.trim()) { e.preventDefault(); setOverlay(null); go('shop', { cat: 'All', q: 'q=' + encodeURIComponent(q.trim()) }); } }} /></div>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="muted sm">Trending:</span>
            {['Kanjivaram', 'Bridal', 'Cotton', 'Organza', 'Jhumkas'].map(t => <button key={t} className="chip" onClick={() => setQ(t === 'Kanjivaram' ? 'Kan' : t)}>{t}</button>)}
          </div>
          <div className="sres">
            {res.length ? res.map(p => (
              <a key={p.id} className="sr" href={pathFor('product', { slug: p.slug })} onClick={e => { e.preventDefault(); go('product', { slug: p.slug }); }}>
                <span className="th"><ProductImage p={p} /></span><span><b>{p.name}</b><span className="muted sm">{fmt(p.price)} · {p.fab}</span></span>
              </a>
            )) : <p className="muted">No pieces match “{q}”. Try “silk”, “bridal” or “cotton”.</p>}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function MenuSheet() {
  const { overlay, setOverlay, wish } = useStore();
  const links: [string, string, string?][] = [['Shop all', 'shop', 'All'], ['Sarees', 'shop', 'Sarees'], ['Lehengas', 'shop', 'Lehengas'], ['Kurtis and sets', 'shop', 'Kurtis'], ['Co-ords', 'shop', 'Co-ords'], ['Jewellery', 'shop', 'Jewellery'], ['Bridal edit', 'bridal']];
  return (
    <Sheet open={overlay === 'menu'} onOpenChange={o => setOverlay(o ? 'menu' : null)}>
      <SheetContent side="left" className="drawer-panel w-[88%] sm:max-w-[380px] p-0 gap-0 flex flex-col">
        <SheetHeader className="p-head text-left"><SheetTitle className="sr-only">Menu</SheetTitle><SheetDescription className="sr-only">Browse the store</SheetDescription><Logo /></SheetHeader>
        <div className="p-body">
          <div className="mlinks">{links.map(([l, to, c]) => <Go key={l} to={to} cat={c}>{l} <Icon n="chev" s={18} /></Go>)}</div>
          <div style={{ display: 'grid', gap: 12, marginTop: 10 }}>
            <Go to="wishlist" className="row"><Icon n="heart" />Wishlist{wish.length > 0 && <span className="muted">({wish.length})</span>}</Go>
            <Go to="account" className="row"><Icon n="user" />Your account</Go>
            <Go to="track" className="row"><Icon n="truck" />Track an order</Go>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function SizeGuide() {
  const { overlay, setOverlay } = useStore();
  const rows = [['32', '32', '27', '13.5', '10'], ['34', '34', '29', '14', '10.5'], ['36', '36', '31', '14.5', '11'], ['38', '38', '33', '15', '11'], ['40', '40', '35', '15.5', '11.5'], ['42', '42', '37', '16', '12']];
  return (
    <Dialog open={overlay === 'size'} onOpenChange={o => setOverlay(o ? 'size' : null)}>
      <DialogContent className="size-dialog">
        <DialogHeader><DialogTitle className="h3">Size guide</DialogTitle>
          <DialogDescription>Blouse measurements in inches. Measure around the fullest part of the bust with a soft tape.</DialogDescription></DialogHeader>
        <Table>
          <TableHeader><TableRow>{['Blouse size', 'Bust', 'Under-bust', 'Shoulder', 'Sleeve'].map(h => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{rows.map(r => <TableRow key={r[0]}>{r.map((c, i) => <TableCell key={i} className="tabular-nums">{c}</TableCell>)}</TableRow>)}</TableBody>
        </Table>
        <p className="muted sm">Kurtis and lehengas: XS 32 · S 34 · M 36 · L 38 · XL 40 (bust, inches). Not sure? Choose “Unstitched” and we’ll send a measurement form on WhatsApp.</p>
      </DialogContent>
    </Dialog>
  );
}

export function Crumbs({ items }: { items: [string, string?, string?][] }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      {items.map(([l, to, cat], i) => (
        <span key={i} className="row" style={{ gap: 8 }}>
          {i > 0 && <span>/</span>}
          {to ? <Go to={to} cat={cat}>{l}</Go> : <span>{l}</span>}
        </span>
      ))}
    </nav>
  );
}

/** Adds `.in` to [data-reveal] elements as they scroll into view (including ones rendered later). */
export function RevealObserver({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    const scan = () => root.querySelectorAll('[data-reveal]:not(.in)').forEach(el => io.observe(el));
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(root, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, []);
  return <main ref={ref}>{children}</main>;
}

/**
 * "Someone in Chennai bought …" — from real orders of the last 72 hours only (/api/aaromaley/recent-buys).
 * Shows at most 3 notes per page visit, never on checkout or account pages; closing it hides it for the session.
 */
export function RecentBuys() {
  const { route, byId, go } = useStore();
  const [list, setList] = useState<RecentBuy[]>([]);
  const [i, setI] = useState(-1);
  const hidden = ['checkout', 'success', 'login', 'account'].includes(route);

  useEffect(() => {
    let off = false;
    try { if (sessionStorage.getItem('aar_rb_off')) return; } catch { /* storage blocked */ }
    const t = window.setTimeout(() => { recentBuys().then(l => { if (!off) setList(l.filter(b => byId(b.productId))); }); }, 6000);
    return () => { off = true; window.clearTimeout(t); };
  }, [byId]);

  useEffect(() => {
    if (!list.length) return;
    const shows = Math.min(3, list.length);
    let n = 0;
    let tShow = 0;
    let tHide = 0;
    const next = () => {
      if (n >= shows) return;
      setI(n);
      tHide = window.setTimeout(() => { setI(-1); n += 1; tShow = window.setTimeout(next, 20000); }, 7000);
    };
    tShow = window.setTimeout(next, 3000);
    return () => { window.clearTimeout(tShow); window.clearTimeout(tHide); };
  }, [list]);

  const b = i >= 0 ? list[i] : null;
  const p = b ? byId(b.productId) : undefined;
  if (!b || !p || hidden) return null;
  const close = () => { setList([]); setI(-1); try { sessionStorage.setItem('aar_rb_off', '1'); } catch { /* storage blocked */ } };
  return (
    <div className="rb-toast" role="status" aria-live="polite">
      <a className="rb-th" href={pathFor('product', { slug: p.slug })} onClick={e => { e.preventDefault(); go('product', { slug: p.slug }); }}><ProductImage p={p} /></a>
      <div className="rb-tx"><span className="muted sm">Someone{b.city ? ` in ${b.city}` : ''} bought</span><b>{p.name}</b><span className="muted sm">{ago(b.minutesAgo)}</span></div>
      <button className="rb-x" aria-label="Hide purchase notes" onClick={close}>×</button>
    </div>
  );
}
