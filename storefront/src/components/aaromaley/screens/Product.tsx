'use client';

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type UIEvent } from 'react';
import type { Reel } from '@/lib/reels';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { COD_FEE, fmt, FREE_SHIPPING_FROM, ONLINE_DISCOUNT } from '@/lib/format';
import { pushRecent } from '@/lib/recent';
import { productStats, type Stats } from '@/lib/proof';
import { useStore } from '@/lib/store';
import { productItem, track } from '@/lib/track';
import type { Product as P } from '@/lib/types';
import { Go, Icon, ProductCard, ProductImage, TagPill } from '../brand';
import { Crumbs } from '../layout';
import { FloatingReel, GalleryReel } from '../Reels';
import Affordability from '../Affordability';
import ShareProduct from '../Share';

/*
 * Product page: decide → buy → reassure.
 * Desktop: photos stacked on the left, details stay in view on the right.
 * Mobile: the name on top, then swipeable photos, and a buy bar fixed to the bottom.
 * Order of details: name, rating, price with the return line, delivery check, what's included
 * or sizing, buttons, then the long-form details.
 */
const PAIRS: Record<string, string[]> = { Sarees: ['Jewellery'], Lehengas: ['Jewellery'], Kurtis: ['Jewellery', 'Co-ords'], 'Co-ords': ['Kurtis', 'Jewellery'], Jewellery: ['Sarees', 'Lehengas'] };

const MAX_QTY = 10;

export default function Product({ product: p }: { product: P }) {
  const { products, wish, toggleWish, addToCart, setOverlay, go } = useStore();
  const [shown, setShown] = useState(0);
  const [pin, setPin] = useState('');
  type Delivery = { known: boolean; serviceable: boolean; cod: boolean; days_min: number | null; days_max: number | null };
  const [pinRes, setPinRes] = useState<{ s: 'loading' | 'invalid' | 'ok' | 'none' | 'unknown'; v: string; d?: Delivery } | null>(null);
  const [adding, setAdding] = useState(false);
  const [allReviews, setAllReviews] = useState(false);
  // Customers' photos on published reviews (sent from the "rate your purchase" page).
  const [rvPhotos, setRvPhotos] = useState<Record<string, string[]>>({});
  useEffect(() => {
    let live = true;
    fetch(`/api/aaromaley/review-photos?product=${p.id}`, { headers: { Accept: 'application/json' } })
      .then(r => (r.ok ? r.json() : {})).then(j => { if (live) setRvPhotos(j); }).catch(() => {});
    return () => { live = false; };
  }, [p.id]);
  const [qty, setQty] = useState(1);
  // Real stock left and real units sold in the last 24 hours (never invented).
  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => {
    let live = true;
    setStats(null);
    productStats([p.id]).then(s => { if (live) setStats(s[p.id] ?? null); });
    return () => { live = false; };
  }, [p.id]);
  // Recently viewed: ids from this browser's storage, read after mount so the server and first client render match.
  const [recentIds, setRecentIds] = useState<number[]>([]);
  useEffect(() => { setRecentIds(pushRecent(p.id)); }, [p.id]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { track('view_item', { value: p.price, items: [productItem(p)] }); }, [p.id]);
  const [barOn, setBarOn] = useState(false);
  const ctaRef = useRef<HTMLDivElement>(null);
  const w = wish.includes(p.id);
  const imgCount = Math.max(1, p.images.length);
  const similar = products.filter(x => x.cat === p.cat && x.id !== p.id && x.images.length).slice(0, 8);
  const pair = products.filter(x => (PAIRS[p.cat] ?? []).includes(x.cat)).slice(0, 4);
  const goesWith = products.filter(x => (PAIRS[p.cat] ?? []).includes(x.cat) && x.id !== p.id && x.inStock && x.images.length).slice(0, 2);
  const recent = recentIds.filter(id => id !== p.id).map(id => products.find(x => x.id === id)).filter((x): x is P => !!x && x.images.length > 0).slice(0, 8);
  const [addingId, setAddingId] = useState<string | null>(null);
  const addPair = async (x: P) => { setAddingId(String(x.id)); await addToCart(x, null, 1); setAddingId(null); };

  // Desktop: the sticky bar shows once the main buttons have scrolled up out of view.
  useEffect(() => {
    const el = ctaRef.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => setBarOn(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const check = async (e: FormEvent) => {
    e.preventDefault();
    const v = pin.trim();
    if (!/^[1-9]\d{5}$/.test(v)) { setPinRes({ s: 'invalid', v }); return; }
    setPinRes({ s: 'loading', v });
    try {
      const r = await fetch(`/api/aaromaley/delivery?pincode=${v}`, { headers: { Accept: 'application/json' } });
      const d: Delivery = await r.json();
      setPinRes({ s: !r.ok || !d.known ? 'unknown' : d.serviceable ? 'ok' : 'none', v, d });
    } catch { setPinRes({ s: 'unknown', v }); }
  };
  // The product's reel (caption has its SKU) is added as the last gallery slide.
  const [reel, setReel] = useState<Reel | null>(null);
  const hasReel = !!reel;
  const slideCount = imgCount + (hasReel ? 1 : 0);
  // Gallery: one big photo (swipe / arrows / keys) kept in step with the thumbnail strip below it.
  const galRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const [stripEnds, setStripEnds] = useState({ l: false, r: false });
  useEffect(() => { setReel(null); setShown(0); galRef.current?.scrollTo({ left: 0 }); }, [p.id]);
  const onSwipe = (e: UIEvent<HTMLDivElement>) => { const el = e.currentTarget; setShown(Math.round(el.scrollLeft / el.clientWidth)); };
  const goTo = (i: number) => {
    const el = galRef.current; if (!el) return;
    const n = Math.max(0, Math.min(slideCount - 1, i));
    el.scrollTo({ left: n * el.clientWidth, behavior: 'smooth' });
    setShown(n);
  };
  const onGalKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(shown + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(shown - 1); }
  };
  const checkStrip = () => {
    const s = stripRef.current; if (!s) return;
    setStripEnds({ l: s.scrollLeft > 2, r: s.scrollLeft + s.clientWidth < s.scrollWidth - 2 });
  };
  useEffect(() => {
    checkStrip();
    window.addEventListener('resize', checkStrip);
    return () => window.removeEventListener('resize', checkStrip);
  }, [slideCount]);
  // Keep the current thumbnail in view inside the strip (sideways only, the page itself doesn't jump).
  useEffect(() => {
    const s = stripRef.current; const t = s?.children[shown] as HTMLElement | undefined;
    if (!s || !t) return;
    if (t.offsetLeft < s.scrollLeft) s.scrollTo({ left: t.offsetLeft - 4, behavior: 'smooth' });
    else if (t.offsetLeft + t.offsetWidth > s.scrollLeft + s.clientWidth) s.scrollTo({ left: t.offsetLeft + t.offsetWidth - s.clientWidth + 4, behavior: 'smooth' });
  }, [shown]);
  const moveStrip = (dir: number) => { const s = stripRef.current; if (s) s.scrollBy({ left: dir * s.clientWidth * 0.8, behavior: 'smooth' }); };
  // The bag API takes a quantity, so the stepper's value goes through in one request.
  const add = async () => { setAdding(true); await addToCart(p, document.getElementById('pdpMain'), qty); setAdding(false); };
  const buy = async () => { setAdding(true); const ok = await addToCart(p, null, qty); setAdding(false); if (ok) go('checkout'); };
  const specs: [string, string][] = [
    ['Fabric', p.fab || '—'],
    ['Colour', p.tone || '—'],
    ['Suitable for', p.occ.length ? p.occ.join(', ') : '—'],
  ];
  const heart = <button className={`heart-lg ${w ? 'on' : ''}`} aria-label={w ? 'Remove from wishlist' : 'Save to wishlist'} aria-pressed={w} onClick={e => toggleWish(p.id, e.currentTarget)}><Icon n="heart" /></button>;
  // Sarees: nothing about a blouse unless the product's own description says so (owner's rule, 29 Nov 2026).
  const fit = p.cat === 'Jewellery' || p.cat === 'Sarees' ? null
    : 'We confirm your size on WhatsApp before dispatch. Free size exchange within 7 days.';

  return (
    <section className="screen" data-screen="product">
      <div className="wrap">
        <Crumbs items={[['Home', 'home'], [p.cat, 'shop', p.cat], [p.name]]} />
        <div className="pdp">
          {/* Name first: on phones it sits above the photo (Arun's fix, 18 Dec 2026); on desktop the CSS keeps it at the top of the right column. */}
          <div className="info-head">
            {p.fab && <p className="eyebrow">{p.fab}</p>}
            <h1>{p.name}</h1>
            {stats && stats.sold24h >= 2 && <p className="sold24"><span aria-hidden="true">🔥</span> {stats.sold24h} sold in last 24 hours</p>}
            <p className="muted sm sku">SKU: {p.sku}</p>
            {p.n > 0 && <a href="#reviews" className="rating"><span className="rpill">{p.r} ★</span><span>{p.n} {p.n === 1 ? 'review' : 'reviews'}</span></a>}
          </div>
          <div className="gal-wrap">
            <div className="gal-main" onKeyDown={onGalKey}>
              <div className="gal" ref={galRef} onScroll={onSwipe} tabIndex={0} role="region" aria-roledescription="carousel" aria-label={`${p.name} photos, use the arrow keys to move`}>
                {Array.from({ length: imgCount }, (_, v) => (
                  <div key={v} className="gal-img" id={v === 0 ? 'pdpMain' : undefined}><ProductImage p={p} v={v} eager={v === 0} /></div>
                ))}
                <GalleryReel product={p} onFound={setReel} />
              </div>
              {slideCount > 1 && <>
                <button className="gal-arrow prev" aria-label="Previous photo" disabled={shown <= 0} onClick={() => goTo(shown - 1)}><Icon n="back" s={20} /></button>
                <button className="gal-arrow next" aria-label="Next photo" disabled={shown >= slideCount - 1} onClick={() => goTo(shown + 1)}><Icon n="chev" s={20} /></button>
                <span className="gal-count" aria-live="polite">{shown + 1} / {slideCount}</span>
              </>}
            </div>
            {slideCount > 1 && <div className="gal-thumbs">
              {stripEnds.l && <button className="th-arrow l" aria-label="Scroll thumbnails left" onClick={() => moveStrip(-1)}><Icon n="back" s={16} /></button>}
              <div className="th-strip" ref={stripRef} onScroll={checkStrip}>
                {Array.from({ length: imgCount }, (_, v) => (
                  <button key={v} className={`th-btn ${v === shown ? 'on' : ''}`} aria-label={`Show photo ${v + 1} of ${imgCount}`} aria-current={v === shown} onClick={() => goTo(v)}>
                    <ProductImage p={p} v={v} />
                  </button>
                ))}
                {reel && <button className={`th-btn th-reel ${shown === imgCount ? 'on' : ''}`} aria-label="Show the reel" aria-current={shown === imgCount} onClick={() => goTo(imgCount)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {reel.cover ? <img src={reel.cover} alt="" loading="lazy" /> : <span className="th-reel-bg" />}
                  <span className="th-play" aria-hidden="true"><Icon n="play" s={14} /></span>
                </button>}
              </div>
              {stripEnds.r && <button className="th-arrow r" aria-label="Scroll thumbnails right" onClick={() => moveStrip(1)}><Icon n="chev" s={16} /></button>}
            </div>}
          </div>

          <div className="info">
            <div>
              {p.tag && <div className="pdp-tags"><TagPill tag={p.tag} /></div>}
              <div className="pbig"><b className={p.mrp ? "now" : undefined}>{fmt(p.price)}</b>{p.mrp ? <><s>MRP {fmt(p.mrp)}</s><span className="save-badge">Save {fmt(p.mrp - p.price)}</span></> : null}</div>
              <p className="muted sm">Price includes GST{p.price >= FREE_SHIPPING_FROM ? '. This piece ships free.' : '.'}</p>
              {/* Terms as written on the refund policy page (7 days of delivery; unused, unwashed, original tags). */}
              <p className="pdp-return sm"><Icon n="refresh" s={14} /><span>Return or exchange within 7 days of delivery (unused, with original tags). <Go to="refund-policy" className="link">Return policy</Go></span></p>
              {p.inStock && p.price >= 1000 && <Affordability amount={p.price} />}
            </div>
            {/* Delivery check sits right under the price (Arun's list, 18 Dec 2026). */}
            <div className="pdp-pin">
              <div className="lbl">Check delivery to your pincode</div>
              <form className="pin" onSubmit={check}><label htmlFor="pinIn" className="sr-only">Pincode</label>
                <input id="pinIn" inputMode="numeric" autoComplete="postal-code" maxLength={6} value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ''))} placeholder="6-digit pincode" /><button>Check</button></form>
              {pinRes && <div className="pin-res" role="status">
                {pinRes.s === 'loading' && <div className="muted">Checking {pinRes.v}…</div>}
                {pinRes.s === 'invalid' && <div style={{ color: 'var(--err)' }}>Enter a valid 6-digit Indian pincode.</div>}
                {pinRes.s === 'none' && <div style={{ color: 'var(--err)' }}>Sorry, we can’t deliver to {pinRes.v} yet. Message us on WhatsApp and we’ll see what we can do.</div>}
                {(pinRes.s === 'ok' || pinRes.s === 'unknown') && <>
                  {/* courier transit days + 1–2 days to pack and dispatch; if the courier can't be asked, our general promise */}
                  <div className="ok-t"><Icon n="truck" s={16} /> Delivered in about {pinRes.s === 'ok' && pinRes.d?.days_min && pinRes.d.days_max ? `${pinRes.d.days_min + 1}–${pinRes.d.days_max + 2}` : '5–7'} working days to {pinRes.v}</div>
                  {pinRes.s === 'ok' && pinRes.d && !pinRes.d.cod
                    ? <div><Icon n="cash" s={16} /> Cash on delivery isn’t available here. Pay online with UPI, card or net banking.</div>
                    : <div><Icon n="cash" s={16} /> Cash on delivery on orders up to ₹10,000 · {fmt(COD_FEE)} fee</div>}
                  <div><Icon n="refresh" s={16} /> 7-day return or exchange</div>
                </>}
              </div>}
            </div>
            {p.shortDescription && <p className="info-lede">{p.shortDescription}</p>}
            {fit && <div className="fit">
              <div className="lbl"><span>{p.cat === 'Sarees' ? 'Blouse' : 'Size'}</span><button className="link sm" onClick={() => setOverlay('size')}>Size guide</button></div>
              <p className="sm muted">{fit}</p>
            </div>}
            {p.inStock && stats?.left != null && <div className="stock-left" role="status">
              <p>{stats.left > 0 ? <>Please hurry! Only {stats.left} left in stock</> : <>0 left in stock</>}</p>
              <div className="stock-bar"><i style={{ width: Math.max(8, Math.min(100, stats.left * 10)) + '%' }} /></div>
            </div>}
            {p.inStock && <div className="qty-card soft">
              <span id="qtyLbl">Quantity</span>
              <div className="stepper" role="group" aria-labelledby="qtyLbl">
                <button aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => setQty(q => Math.max(1, q - 1))}><Icon n="minus" s={16} /></button>
                <output aria-live="polite">{qty}</output>
                <button aria-label="Increase quantity" disabled={qty >= MAX_QTY} onClick={() => setQty(q => Math.min(MAX_QTY, q + 1))}><Icon n="plus" s={16} /></button>
              </div>
            </div>}
            <div className="cta-row" ref={ctaRef}>
              <button className="btn btn-wine" disabled={adding || !p.inStock} onClick={add}><Icon n="bag" s={18} /> {p.inStock ? 'Add to bag' : 'Sold out'}</button>
              <button className="btn btn-line" style={{ color: 'var(--brand)' }} disabled={adding || !p.inStock} onClick={buy}>Buy now</button>
              {heart}
            </div>
            <ul className="trust-row">
              <li><Icon n="truck" s={16} /><span>Free shipping above {fmt(FREE_SHIPPING_FROM)}</span></li>
              <li><Icon n="cash" s={16} /><span>Cash on delivery</span></li>
              <li><Icon n="refresh" s={16} /><span>7-day return or exchange</span></li>
              <li><Icon n="lock" s={16} /><span>Secure payments</span></li>
            </ul>
            <ShareProduct p={p} />
            {goesWith.length > 0 && <div className="gw">
              <div className="lbl"><span>Goes well with</span></div>
              {goesWith.map(x => (
                <div className="gw-row" key={x.id}>
                  <Go to="product" slug={x.slug} className="gw-th" ariaLabel={x.name}><ProductImage p={x} /></Go>
                  <Go to="product" slug={x.slug} className="gw-t"><b>{x.name}</b><span>{fmt(x.price)}{x.mrp > 0 && <s>{fmt(x.mrp)}</s>}</span></Go>
                  <button className="btn btn-line btn-sm" disabled={addingId !== null} onClick={() => addPair(x)} aria-label={`Add ${x.name} to bag`}>+ Add</button>
                </div>
              ))}
            </div>}
            <dl className="spec soft">
              {specs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
            <p className="pdp-offer"><Icon n="tag" s={16} /><span>Use <b>AAROMALEY10</b> for 10% off your first order.<br /><span className="muted sm">Buy 2, save 5% · Buy 3 or more, save 10%<br />Pay online and save {fmt(ONLINE_DISCOUNT)} · Cash on delivery adds {fmt(COD_FEE)}</span></span></p>
            {/* Below the buttons, so Add to bag stays in the first screen on a laptop. */}
            {similar.length > 0 && <div>
              <div className="lbl"><span>Similar pieces</span></div>
              <div className="sim" role="list" aria-label="Similar pieces">
                {similar.map(x => (
                  <Go key={x.id} to="product" slug={x.slug} className="sim-card" ariaLabel={`${x.name}, ${fmt(x.price)}`}>
                    <ProductImage p={x} />
                    <span className="glass"><b>{x.name}</b><span>{fmt(x.price)}</span></span>
                  </Go>
                ))}
              </div>
            </div>}
            <Accordion type="multiple" defaultValue={['details']} className="pdp-acc">
              <AccordionItem value="details"><AccordionTrigger>Product details</AccordionTrigger>
                <AccordionContent><div className="rich" dangerouslySetInnerHTML={{ __html: p.description || '<p>Details coming soon.</p>' }} /></AccordionContent></AccordionItem>
              <AccordionItem value="care"><AccordionTrigger>Fabric and care</AccordionTrigger><AccordionContent>Dry clean only for the first three washes. Store wrapped in muslin, away from direct sunlight. Refold every few months to protect the zari.</AccordionContent></AccordionItem>
              <AccordionItem value="ship"><AccordionTrigger>Shipping and exchange</AccordionTrigger><AccordionContent>Ships in 1–2 days from Chennai. Free shipping above ₹1,499, otherwise ₹99. Size exchange within 7 days of delivery.</AccordionContent></AccordionItem>
            </Accordion>
          </div>
        </div>

        {p.n > 0 && <div className="sec reviews" id="reviews">
          <h2 className="h2">Reviews</h2>
          <div className="rv-wrap">
            <div className="rv-sum">
              <div className="rv-avg">{p.r.toFixed(1)}<span>★</span></div>
              <p className="muted sm">{p.n} {p.n === 1 ? 'review' : 'reviews'}</p>
              {[5, 4, 3, 2, 1].map(st => { const c = p.reviews.filter(r => r.rating === st).length; return (
                <div key={st} className="rv-bar"><span>{st}★</span><i><b style={{ width: `${(c / p.n) * 100}%` }} /></i><span>{c}</span></div>); })}
            </div>
            <ul className="rv-list">
              {(allReviews ? p.reviews : p.reviews.slice(0, 3)).map(r => (
                <li key={r.id}>
                  <div className="rv-head"><span className="rpill">{r.rating} ★</span><b>{r.title}</b></div>
                  <p>{r.comment}</p>
                  {(rvPhotos[r.id] ?? []).length > 0 && <div className="rv-photos">{rvPhotos[r.id].map((u, k) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <a key={u} href={u} target="_blank" rel="noopener noreferrer"><img src={u} alt={`Customer photo ${k + 1} from ${r.name}`} loading="lazy" /></a>))}</div>}
                  <p className="rv-by muted sm">{r.name}<span className="rv-ver"><Icon n="check" s={12} /> Verified buyer</span></p>
                </li>))}
              {p.reviews.length > 3 && !allReviews && <li><button className="link" onClick={() => setAllReviews(true)}>Show all {p.reviews.length} reviews</button></li>}
            </ul>
          </div>
        </div>}

        {pair.length > 0 && <div className="sec" style={{ paddingTop: 0 }}>
          <h2 className="h2 sec-title">Pairs well with</h2>
          <div className="grid4">{pair.map(x => <ProductCard key={x.id} p={x} />)}</div>
        </div>}

        {recent.length > 0 && <div className="sec" style={{ paddingTop: 0 }}>
          <h2 className="h2 sec-title">Recently viewed</h2>
          <div className="prow" role="list" aria-label="Recently viewed">
            {recent.map(x => <div role="listitem" key={x.id}><ProductCard p={x} /></div>)}
          </div>
        </div>}
      </div>
      <FloatingReel product={p} />
      {/* Desktop: appears once the main buttons scroll out of view. Phones keep the buy bar below. */}
      <div className={`pdp-dock ${barOn ? 'on' : ''}`} aria-hidden={!barOn} inert={!barOn}>
        <span className="dock-th"><ProductImage p={p} /></span>
        <div className="dock-t"><b>{p.name}</b><span>{fmt(p.price)}{qty > 1 ? `, quantity ${qty}` : ''}</span></div>
        <button className="btn btn-wine btn-sm" disabled={adding || !p.inStock} onClick={add}>{p.inStock ? 'Add to bag' : 'Sold out'}</button>
        <button className="btn btn-line btn-sm" disabled={adding || !p.inStock} onClick={buy}>Buy now</button>
      </div>
      <div className="pdp-bar">
        <div className="bar-price"><b className={p.mrp ? "now" : undefined}>{fmt(p.price)}</b>{p.mrp ? <span><s>{fmt(p.mrp)}</s> <em className="bar-save">Save {fmt(p.mrp - p.price)}</em></span> : <span>incl. GST</span>}</div>
        {heart}
        <button className="btn btn-wine" disabled={adding || !p.inStock} onClick={add}>{p.inStock ? 'Add to bag' : 'Sold out'}</button>
      </div>
    </section>
  );
}
