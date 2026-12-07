'use client';

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject, type TouchEvent } from 'react';
import { fmt } from '@/lib/format';
import { canAutoplay, fetchReels, type Reel } from '@/lib/reels';
import { RM, useStore } from '@/lib/store';
import type { Product } from '@/lib/types';
import { Go, Icon, ProductImage } from './brand';

/*
 * Instagram reels, pulled onto our server automatically (nothing is uploaded by hand):
 *  - WatchAndBuy: the homepage row with every reel on the server (newest 100). Cards play silently while on screen; ‹ › scroll the row.
 *  - ReelPlayer: full-screen player with sound, ‹ › (or swipe) for the previous/next reel, and the
 *    product from the caption's SKU with Add to bag.
 *  - FloatingReel: a small reel in the corner of a product page, only when a reel's caption has that product's SKU.
 */

const SOUND = '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/>';
const MUTED = '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>';
const Svg = ({ d, s = 20 }: { d: string; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />
);

/** Plays a muted card video only while it is on screen (and only if the shopper allows motion/data). */
function useInViewPlay(ref: RefObject<HTMLVideoElement | null>, on = true) {
  useEffect(() => {
    const v = ref.current;
    if (!v || !on || !canAutoplay() || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { v.muted = true; v.play().catch(() => {}); } else v.pause();
    }, { threshold: 0.6 });
    io.observe(v);
    return () => { io.disconnect(); v.pause(); };
  }, [ref, on]);
}

function ProductMini({ p, onNavigate }: { p: Product; onNavigate?: () => void }) {
  return (
    <Go to="product" slug={p.slug} className="reel-prod" ariaLabel={`${p.name}, ${fmt(p.price)}`} onNavigate={onNavigate}>
      <span className="reel-prod-th"><ProductImage p={p} /></span>
      <span className="reel-prod-t"><b>{p.name}</b><span>{p.mrp ? <span className="now">{fmt(p.price)}</span> : fmt(p.price)}{p.mrp ? <> <s>{fmt(p.mrp)}</s> <em>Save {fmt(p.mrp - p.price)}</em></> : null}</span></span>
    </Go>
  );
}

function ReelCard({ r, onOpen, product }: { r: Reel; onOpen: () => void; product?: Product }) {
  const v = useRef<HTMLVideoElement>(null);
  useInViewPlay(v, !!r.video);
  return (
    <div className="reel-item" role="listitem">
      <button className="reel-card" onClick={onOpen} aria-label={`Play reel: ${r.caption || 'Aaromaley on Instagram'}`}>
        {r.video
          ? <video ref={v} src={r.video} poster={r.cover ?? undefined} muted loop playsInline preload="none" tabIndex={-1} aria-hidden="true" />
          : r.cover && <img src={r.cover} alt="" loading="lazy" />}
        <span className="reel-play" aria-hidden="true"><Icon n="play" s={16} /></span>
      </button>
      {product ? <ProductMini p={product} /> : r.caption && <p className="reel-cap">{r.caption}</p>}
    </div>
  );
}

/**
 * "Watch and Buy" row (homepage, and the top of the shop/category pages). renderHead draws the section title with
 * the arrow buttons; prefer puts matching reels first (e.g. reels of this category's pieces); className replaces
 * the homepage section wrapper.
 */
export function WatchAndBuy({ renderHead, prefer, className = 'sec wrap' }: { renderHead: (side: ReactNode) => ReactNode; prefer?: (r: Reel) => boolean; className?: string }) {
  const { byId } = useStore();
  const [reels, setReels] = useState<Reel[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const row = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const [all, setAll] = useState<Reel[]>([]);
  useEffect(() => { let live = true; fetchReels({ limit: 100 }).then(l => { if (live) setAll(l); }); return () => { live = false; }; }, []);
  useEffect(() => { setReels(prefer ? [...all.filter(prefer), ...all.filter(r => !prefer(r))] : all); }, [all, prefer]);
  const sync = () => {
    const el = row.current; if (!el) return;
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  };
  useEffect(sync, [reels]);
  if (!reels.length) return null;
  const by = (d: number) => row.current?.scrollBy({ left: d * row.current.clientWidth * 0.8, behavior: RM ? 'auto' : 'smooth' });
  const first = (r: Reel) => r.productIds.map(byId).find((p): p is Product => !!p);
  return (
    <div className={className}>
      {renderHead(<>
        <div className="row-ctl">
          <button className="round" aria-label="Previous reels" disabled={edge.start} onClick={() => by(-1)}><Icon n="back" s={18} /></button>
          <button className="round" aria-label="Next reels" disabled={edge.end} onClick={() => by(1)}><Icon n="chev" s={18} /></button>
        </div>
      </>)}
      <div className="reel-row" ref={row} onScroll={sync} role="list" aria-label="Reels from our Instagram">
        {reels.map((r, i) => <ReelCard key={r.id} r={r} product={first(r)} onOpen={() => setOpen(i)} />)}
      </div>
      {open !== null && <ReelPlayer reels={reels} start={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** Full-screen player. ‹ › buttons, arrow keys or a swipe move between reels; Esc closes. */
export function ReelPlayer({ reels, start, onClose }: { reels: Reel[]; start: number; onClose: () => void }) {
  const { byId, addToCart } = useStore();
  const [i, setI] = useState(start);
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [adding, setAdding] = useState(false);
  const vid = useRef<HTMLVideoElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const r = reels[i];
  const prev = i > 0 ? reels[i - 1] : undefined, next = i < reels.length - 1 ? reels[i + 1] : undefined;
  const products = (r?.productIds ?? []).map(byId).filter((p): p is Product => !!p);
  const goTo = useCallback((d: number) => setI(x => Math.min(reels.length - 1, Math.max(0, x + d))), [reels.length]);

  // Lock the page behind, focus the close button, give focus back on close.
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    const html = document.documentElement, was = html.style.overflow;
    html.style.overflow = 'hidden';
    closeBtn.current?.focus();
    return () => { html.style.overflow = was; back?.focus?.(); };
  }, []);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); goTo(1); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); goTo(-1); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [goTo, onClose]);

  // Each reel starts from the beginning with sound; if the browser refuses sound, play muted.
  useEffect(() => {
    const v = vid.current; if (!v) return;
    setProgress(0);
    v.currentTime = 0;
    v.muted = muted;
    v.play().catch(() => { v.muted = true; setMuted(true); v.play().catch(() => {}); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);
  useEffect(() => { if (vid.current) vid.current.muted = muted; }, [muted]);

  const onTouchStart = (e: TouchEvent) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const onTouchEnd = (e: TouchEvent) => {
    const t = touch.current; touch.current = null; if (!t) return;
    const dx = e.changedTouches[0].clientX - t.x, dy = e.changedTouches[0].clientY - t.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 50) return;
    if (Math.abs(dy) > Math.abs(dx)) goTo(dy < 0 ? 1 : -1); else goTo(dx < 0 ? 1 : -1);
  };
  const add = async (p: Product) => { setAdding(true); await addToCart(p, null, 1); setAdding(false); };
  if (!r) return null;

  return (
    <div className="rp" role="dialog" aria-modal="true" aria-label="Reels from our Instagram" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      {prev && <button className="rp-peek rp-peek-l" onClick={() => goTo(-1)} aria-label="Previous reel" tabIndex={-1}>{prev.cover && <img src={prev.cover} alt="" />}</button>}
      {next && <button className="rp-peek rp-peek-r" onClick={() => goTo(1)} aria-label="Next reel" tabIndex={-1}>{next.cover && <img src={next.cover} alt="" />}</button>}
      <button className="rp-nav rp-prev" onClick={() => goTo(-1)} disabled={!prev} aria-label="Previous reel"><Icon n="back" s={22} /></button>
      <div className="rp-stage" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {r.video
          ? <video key={r.id} ref={vid} src={r.video} poster={r.cover ?? undefined} playsInline loop autoPlay muted={muted}
              onClick={e => { const v = e.currentTarget; if (v.paused) v.play().catch(() => {}); else v.pause(); }}
              onTimeUpdate={e => { const v = e.currentTarget; setProgress(v.duration ? v.currentTime / v.duration : 0); }} />
          : <>{r.cover && <img src={r.cover} alt="" />}
              {r.permalink && <a className="btn btn-gold rp-ig-only" href={r.permalink} target="_blank" rel="noopener noreferrer"><Icon n="insta" s={18} /> Watch on Instagram</a>}</>}
        <div className="rp-prog" aria-hidden="true"><i style={{ width: `${progress * 100}%` }} /></div>
        <div className="rp-top">
          <span className="rp-count">{i + 1} / {reels.length}</span>
          {r.video && <button onClick={() => setMuted(m => !m)} aria-label={muted ? 'Turn sound on' : 'Turn sound off'} aria-pressed={!muted}><Svg d={muted ? MUTED : SOUND} /></button>}
          {r.permalink && <a href={r.permalink} target="_blank" rel="noopener noreferrer" aria-label="Open on Instagram"><Icon n="insta" s={20} /></a>}
          <button ref={closeBtn} onClick={onClose} aria-label="Close reels"><Icon n="x" s={20} /></button>
        </div>
        <div className="rp-bottom">
          {products.length > 0
            ? <div className="rp-prods">{products.map(p => (
                <div key={p.id} className="rp-prod">
                  <ProductMini p={p} onNavigate={onClose} />
                  <button className="btn btn-gold btn-sm" disabled={adding || !p.inStock} onClick={() => add(p)}>{p.inStock ? 'Add to bag' : 'Sold out'}</button>
                </div>))}
              </div>
            : r.caption && <p className="rp-cap">{r.caption}</p>}
        </div>
      </div>
      <button className="rp-nav rp-next" onClick={() => goTo(1)} disabled={!next} aria-label="Next reel"><Icon n="chev" s={22} /></button>
    </div>
  );
}

/** Product page: a small reel in the corner when a reel's caption has this product's SKU. Closing hides it for this visit. */
export function FloatingReel({ product }: { product: Product }) {
  const [reels, setReels] = useState<Reel[]>([]);
  const [off, setOff] = useState(true);
  const [open, setOpen] = useState(false);
  const v = useRef<HTMLVideoElement>(null);
  const key = `aar_fr_off_${product.id}`;
  useEffect(() => {
    let live = true;
    setReels([]);
    try { setOff(sessionStorage.getItem(key) === '1'); } catch { setOff(false); }
    fetchReels({ product: product.id, limit: 5 }).then(l => { if (live) setReels(l); });
    return () => { live = false; };
  }, [product.id, key]);
  const r = reels[0];
  useEffect(() => {
    const el = v.current;
    if (el && r?.video && canAutoplay()) { el.muted = true; el.play().catch(() => {}); }
  }, [r, off]);
  if (!r || off) return <>{open && reels.length > 0 && <ReelPlayer reels={reels} start={0} onClose={() => setOpen(false)} />}</>;
  const close = () => { setOff(true); try { sessionStorage.setItem(key, '1'); } catch { /* storage blocked */ } };
  return (<>
    <div className="freel">
      <button className="freel-open" onClick={() => setOpen(true)} aria-label={`Watch the reel of ${product.name}`}>
        {r.video
          ? <video ref={v} src={r.video} poster={r.cover ?? undefined} muted loop playsInline preload="metadata" tabIndex={-1} aria-hidden="true" />
          : r.cover && <img src={r.cover} alt="" />}
        <span className="reel-play" aria-hidden="true"><Icon n="play" s={14} /></span>
      </button>
      <button className="freel-x" onClick={close} aria-label="Hide the reel"><Icon n="x" s={14} /></button>
    </div>
    {open && <ReelPlayer reels={reels} start={0} onClose={() => setOpen(false)} />}
  </>);
}

/**
 * The product's own reel as the last slide of the product photo gallery (only when a reel's caption has this
 * product's SKU). Plays silently while on screen; a tap opens the full-screen player with sound.
 */
export function GalleryReel({ product, onFound }: { product: Product; onFound?: (reel: Reel | null) => void }) {
  const [reels, setReels] = useState<Reel[]>([]);
  const [open, setOpen] = useState(false);
  const v = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    let live = true;
    setReels([]);
    fetchReels({ product: product.id, limit: 5 }).then(l => { if (live) { setReels(l); onFound?.(l[0] ?? null); } });
    return () => { live = false; };
  }, [product.id, onFound]);
  const r = reels[0];
  useInViewPlay(v, !!r?.video);
  if (!r) return null;
  return (<>
    <div className="gal-img gal-reel">
      <button className="gal-reel-btn" onClick={() => setOpen(true)} aria-label={`Watch the reel of ${product.name}`}>
        {r.video
          ? <video ref={v} src={r.video} poster={r.cover ?? undefined} muted loop playsInline preload="metadata" tabIndex={-1} aria-hidden="true" />
          : r.cover && <img src={r.cover} alt="" loading="lazy" />}
        <span className="gal-reel-tag" aria-hidden="true"><Icon n="play" s={14} /> Watch the reel</span>
      </button>
    </div>
    {open && <ReelPlayer reels={reels} start={0} onClose={() => setOpen(false)} />}
  </>);
}
