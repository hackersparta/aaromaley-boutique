'use client';

import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import { fmt } from '@/lib/format';
import { MARK_SVG } from '@/lib/mark';
import { pathFor, useStore } from '@/lib/store';
import type { Product } from '@/lib/types';

const IC: Record<string, string> = {
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
  heart: '<path d="M12 20s-8-5.2-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 9c0 5.8-8 11-8 11z"/>',
  bag: '<path d="M5 8h14l-1 13H6L5 8z"/><path d="M9 8V6a3 3 0 016 0v2"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  chev: '<path d="M9 6l6 6-6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', back: '<path d="M15 5l-7 7 7 7"/>', check: '<path d="M5 12l5 5 9-10"/>',
  truck: '<path d="M2 6h12v11H2zM14 10h5l3 3v4h-8"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  refresh: '<path d="M20 12a8 8 0 11-2.3-5.7"/><path d="M20 4v4h-4"/>', cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.5 8-8 9-4.5-1-8-4.5-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8L3 12z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  pin: '<path d="M12 21s-7-6.2-7-12a7 7 0 0114 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  play: '<path d="M8 5l11 7-11 7z"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  chat: '<path d="M4 20l1.5-4A8 8 0 1112 20a8 8 0 01-4-1l-4 1z"/>', doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>', phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
  grid: '<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><rect x="14" y="14" width="6" height="6"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 17l.7 1.8 1.8.7-1.8.7L19 22l-.7-1.8-1.8-.7 1.8-.7z"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>', bank: '<path d="M3 10l9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18"/>',
  wallet: '<path d="M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H3V7z"/><path d="M3 7l12-3v3"/><circle cx="16" cy="13.5" r="1.2"/>',
  silk: '<path d="M4 18c4-8 12-8 16-12M4 12c3-4 7-6 10-6M8 20c4-4 8-6 12-6"/>',
  insta: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6"/>',
  fb: '<path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V9H7v3h2v9h3v-9h2.6l.4-3H12V7a1 1 0 0 1 1-1h2z"/>',
  yt: '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z"/>',
  box: '<path d="M3 7.5L12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5l9 4.5 9-4.5M12 12v9"/>',
  needle: '<path d="M4 20L16 8"/><path d="M15 5.5a2.1 2.1 0 013 3L16.5 10l-3-3z"/><path d="M18.5 9.5c2 2.5.5 5.5-2.5 6S11 18 12.5 21"/>',
  wa: '<path d="M4 20l1.3-3.8A8.5 8.5 0 1112 20.5a8.4 8.4 0 01-4.1-1.1z"/><path d="M9 8.6c0 3.4 2.9 6.4 6.4 6.4l1.1-1.6-2-1.1-.9.8a5 5 0 01-2.3-2.3l.8-.9-1.1-2z"/>',
};

export function Icon({ n, s = 20, className = '' }: { n: string; s?: number; className?: string }) {
  return <svg className={`ic ${className}`} width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: IC[n] ?? '' }} />;
}

/** Hidden SVG sprite holding the vector logo mark, referenced with <use href="#amark">. */
export function MarkSprite() {
  return <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: MARK_SVG }} />;
}

export function AMark({ className = '', style }: { className?: string; style?: CSSProperties }) {
  // The Aaromaley emblem (the A with the lady), cut from the official logo. Sized by the caller.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/brand/emblem-192.webp" alt="" aria-hidden="true" className={`amark ${className}`} style={{ objectFit: 'contain', ...style }} />;
}

/** Link that navigates through the store's curtain transition, with a real href for SEO and new-tab clicks. */
export function Go({ to, cat, slug, q, className, children, style, ariaLabel, onNavigate, expanded, controls }: {
  to: string; cat?: string; slug?: string; q?: string; className?: string; children: ReactNode; style?: CSSProperties; ariaLabel?: string;
  onNavigate?: () => void; expanded?: boolean; controls?: string;
}) {
  const { go } = useStore();
  return (
    <a href={pathFor(to, { cat, slug, q })} className={className} style={style} aria-label={ariaLabel}
      aria-expanded={expanded} aria-controls={expanded ? controls : undefined}
      onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); onNavigate?.(); go(to, { cat, slug, q }); }}>
      {children}
    </a>
  );
}

export function Logo() {
  return (
    <Go to="home" className="logo" ariaLabel="Aaromaley Boutique home">
      <AMark className="logo-mark" />
      <span className="logo-t"><b>AAROMALEY</b><small>BOUTIQUE</small></span>
    </Go>
  );
}

/** Drawn woven-silk artwork, used when a product has no photograph. */
export function Swatch({ p, v = 0, className = '' }: { p: Pick<Product, 'c1' | 'c2' | 'z' | 'cat'>; v?: number; className?: string }) {
  return <div className={`sw v${v} ${p.cat === 'Jewellery' ? 'jw' : ''} ${className}`} style={{ '--c1': p.c1, '--c2': p.c2, '--z': p.z } as CSSProperties} />;
}

/** Product photo from Bagisto (view index), falling back to the drawn artwork. */
export function ProductImage({ p, v = 0, className = '', eager = false }: { p: Product; v?: number; className?: string; eager?: boolean }) {
  const src = p.images[v] ?? p.images[0];
  if (!src) return <Swatch p={p} v={v} className={className} />;
  return <img className={`pimg ${className}`} src={src} alt={v === 0 ? p.name : ''} loading={eager ? 'eager' : 'lazy'} decoding="async" />;
}

export function Price({ p, qty = 1 }: { p: Product; qty?: number }) {
  return (
    <div className="price">
      {p.mrp
        ? <><s>{fmt(p.mrp * qty)}</s><span className="now">{fmt(p.price * qty)}</span><span className="save-badge">Save {fmt((p.mrp - p.price) * qty)}</span></>
        : fmt(p.price * qty)}
    </div>
  );
}

/** "New" or "Bestseller" pill, from the product's Bagisto flags. */
export function TagPill({ tag, className = '' }: { tag: string; className?: string }) {
  if (!tag) return null;
  return <span className={`tag-pill ${tag === 'New' ? 'is-new' : 'is-best'} ${className}`}>{tag}</span>;
}

/** Five small stars filled to the average, with the review count. */
export function Stars({ r, n }: { r: number; n: number }) {
  return (
    <span className="stars" role="img" aria-label={`Rated ${r.toFixed(1)} out of 5 from ${n} ${n === 1 ? 'review' : 'reviews'}`}>
      <span className="stars-row" aria-hidden="true">★★★★★<span style={{ width: `${(r / 5) * 100}%` }}>★★★★★</span></span>
      <span className="stars-n" aria-hidden="true">({n})</span>
    </span>
  );
}

/**
 * Product card: soft rounded photo with the wishlist heart and a New / Bestseller pill, then name, fabric,
 * rating and price, and an always-visible "Add to bag" pill (a disabled "Sold out" when out of stock).
 */
export function ProductCard({ p }: { p: Product }) {
  const { wish, toggleWish, addToCart } = useStore();
  const w = wish.includes(p.id);
  return (
    <article className="pc">
      <div className="pc-media">
        <Go to="product" slug={p.slug} className="pc-link" ariaLabel={p.name}>
          <ProductImage p={p} v={0} className="s0" /><ProductImage p={p} v={1} className="s1" />
        </Go>
        <TagPill tag={p.tag} className="pc-tag" />
        <button className={`heart ${w ? 'on' : ''}`} aria-label={`Save ${p.name} to wishlist`} aria-pressed={w} onClick={e => toggleWish(p.id, e.currentTarget)}><Icon n="heart" s={18} /></button>
      </div>
      <div className="pc-info">
        <Go to="product" slug={p.slug} className="pc-name">{p.name}</Go>
        {p.fab && <p className="pc-meta">{p.fab}</p>}
        <div className="pc-rating">{p.n > 0 && <Stars r={p.r} n={p.n} />}</div>
        <Price p={p} />
        <button className="pc-add" aria-label={p.inStock ? `Add ${p.name} to bag` : `${p.name} is sold out`} disabled={!p.inStock}
          onClick={(e: MouseEvent<HTMLButtonElement>) => addToCart(p, e.currentTarget.closest('.pc')?.querySelector('.pc-media'))}>
          {p.inStock ? 'Add to bag' : 'Sold out'}
        </button>
      </div>
    </article>
  );
}
