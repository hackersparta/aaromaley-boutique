'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { fabricGroups, fmt, FREE_SHIPPING_FROM, pieces, PRICE_BANDS, topPiece } from '@/lib/format';
import { RM, useStore } from '@/lib/store';
import type { Banner, Product } from '@/lib/types';
import HeroSlider from '../HeroSlider';
import PromoReels from '../PromoReels'; // TEMPORARY promo video banner
import { Go, Icon, ProductCard, ProductImage } from '../brand';
import { WatchAndBuy } from '../Reels';

/*
 * Home, structured like a boutique storefront: banner, occasions, bestsellers, fabrics, collections, then the
 * bridal band (the page's one emerald band), the brand story, a note from the founder and a closing line. (Customer words come back with real reviews.)
 * Content sits on soft white cards over the airy page surface; pills for chips and buttons.
 * Nothing moves by itself except the hero photo settling in on load; rows scroll only when the shopper scrolls them.
 */
const CRAFT: [string, string][] = [
  ['Chosen by hand', 'Every saree is picked by our founder, Suja, from trusted weavers and suppliers.'],
  ['Checked before it ships', 'Each piece is checked for its colour, weave and finish, so what reaches you is the saree you chose.'],
  ['Easy to order', 'Free shipping above ₹1,499, cash on delivery, dispatch in 1–2 working days and a 7-day return or exchange.'],
];
const TRUST: [icon: string, text: string][] = [
  ['cash', 'Cash on delivery across India'], ['truck', `Free shipping above ${fmt(FREE_SHIPPING_FROM)}`], ['refresh', '7-day return or exchange'],
  ['box', 'Ships in 1–2 days from Chennai'], ['needle', 'Blouse stitching on request'],
];
type Tile = { label: string; to: string; cat?: string; q?: string; sku?: string; occ?: string; pick?: (l: Product[]) => Product[] };
const OCCASION_TILES: Tile[] = [
  { label: 'Wedding', to: 'shop', cat: 'All', q: 'occasion=Wedding', occ: 'Wedding', sku: 'AAR-001' },
  { label: 'Festive and puja', to: 'shop', cat: 'All', q: 'occasion=Festive', occ: 'Festive', sku: 'AAR-021' },
  { label: 'Party and sangeet', to: 'shop', cat: 'All', q: 'occasion=Party', occ: 'Party', sku: 'AAR-014' },
  { label: 'Everyday grace', to: 'shop', cat: 'All', q: 'occasion=Everyday', occ: 'Everyday', sku: 'AAR-004' },
];
// H3 story boxes: four ways in, each opening the shop already filtered. Photos are real pieces (preferred SKU first).
type Story = { label: string; line: string; sku: string; cat: string; q?: string; pick: (l: Product[]) => Product[] };
const COTTONS = ['Narayanpet cotton', 'Silk cotton', 'Kanchi cotton'];
const STORY_TILES: Story[] = [
  { label: 'Bridal Edit', line: 'For your big day', sku: 'AAR-S-010', cat: 'Bridal', pick: l => l.filter(p => p.bridal) },
  { label: 'Tissue Silk', line: 'Festive shine, light to wear', sku: 'AAR-S-001', cat: 'All', q: 'fabric=' + encodeURIComponent('Tissue silk'), pick: l => l.filter(p => p.fab.toLowerCase() === 'tissue silk') },
  { label: 'Cotton Classics', line: 'Soft, breathable, everyday elegance', sku: 'AAR-S-020', cat: 'All', q: 'fabric=' + COTTONS.map(encodeURIComponent).join(','), pick: l => l.filter(p => COTTONS.some(c => c.toLowerCase() === p.fab.toLowerCase())) },
  { label: 'Under ₹1,000', line: 'Beautiful sarees, easy on the pocket', sku: 'AAR-S-012', cat: 'All', q: 'max=1000&sort=low', pick: l => l.filter(p => p.price <= 1000) },
];
// H1: one photo tile per category (shown only when the category has pieces).
const CATEGORY_TILES: [label: string, cat: string][] = [
  ['Sarees', 'Sarees'], ['Lehengas', 'Lehengas'], ['Kurtis and sets', 'Kurtis'], ['Co-ords', 'Co-ords'], ['Jewellery', 'Jewellery'],
];
// H2: price bands, in step with the header's "Shop by price" menu (PRICE_BANDS).
// Fits today's ₹850–₹1,499 range. Old bands (Under ₹2,999 / ₹3,000–₹4,999 / ₹5,000–₹9,999 / ₹10,000 & above) are noted in TASKS.md to bring back.
const PRICE_TILES: { label: string; min?: number; max?: number }[] = [
  { label: 'Under ₹1,000', max: 1000 },
  { label: '₹1,001 – ₹1,299', min: 1001, max: 1299 },
  { label: '₹1,300 & above', min: 1300 },
];
type PriceTileData = { label: string; q: string; n: number; items: Product[] };

/**
 * H2 price tile: a photo tile that fades through up to five real pieces from its price range, one every 3 s.
 * Each tile starts at a different moment; it pauses under a finger or mouse and stays still for reduced motion.
 */
function PriceTile({ t, delay }: { t: PriceTileData; delay: number }) {
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const n = t.items.length;
  useEffect(() => {
    if (n < 2 || hold || RM) return;
    let every: number | undefined;
    const start = window.setTimeout(() => {
      setI(k => (k + 1) % n);
      every = window.setInterval(() => setI(k => (k + 1) % n), 3000);
    }, delay);
    return () => { window.clearTimeout(start); window.clearInterval(every); };
  }, [n, hold, delay]);
  return (
    <div className="price-cell" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}
      onTouchStart={() => setHold(true)} onTouchEnd={() => setHold(false)}>
      <Go to="shop" cat="All" q={t.q} className="occ-tile price-tile" ariaLabel={`${t.label}, ${pieces(t.n)}`}>
        {t.items.map((p, k) => <span key={p.id} className={`pt-img ${k === i ? 'on' : ''}`} aria-hidden="true"><ProductImage p={p} /></span>)}
        <span className="glass"><b>{t.label}</b><span>{pieces(t.n)}</span></span>
      </Go>
    </div>
  );
}
const score = (p: Product) => p.n * p.r;

/** Section title on the page surface, a short zari rule under it, and an optional link or controls on the right. */
function SecHead({ title, intro, side }: { title: string; intro?: string; side?: ReactNode }) {
  return (
    <div className="sh">
      <div><h2 className="h2">{title}</h2><span className="zari" aria-hidden="true" />{intro && <p className="sh-intro">{intro}</p>}</div>
      {side && <div className="sh-side">{side}</div>}
    </div>
  );
}

/** Bestsellers: a scroll-snap row. Prev and next buttons on desktop; never scrolls on its own. */
function Row({ list, label }: { list: Product[]; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const sync = () => {
    const el = ref.current; if (!el) return;
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  };
  useEffect(sync, [list]);
  const by = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: RM ? 'auto' : 'smooth' });
  return (<>
    <SecHead title={label} side={<>
      <div className="row-ctl only-d">
        <button className="round" aria-label="Previous pieces" disabled={edge.start} onClick={() => by(-1)}><Icon n="back" s={18} /></button>
        <button className="round" aria-label="Next pieces" disabled={edge.end} onClick={() => by(1)}><Icon n="chev" s={18} /></button>
      </div>
      <Go to="shop" cat="All" q="sort=pop" className="link">View all</Go>
    </>} />
    <div className="prow" ref={ref} onScroll={sync} role="list" aria-label={label}>
      {list.map(p => <div role="listitem" key={p.id}><ProductCard p={p} /></div>)}
    </div>
  </>);
}

/** Shop the collection: tab chips switch a 4-up grid in place. Arrow keys move between tabs. */
function Collections({ tabs }: { tabs: { key: string; label: string; list: Product[]; to: string; cat: string; q?: string }[] }) {
  const [on, setOn] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const t = tabs[on] ?? tabs[0];
  if (!t) return null;
  const keys = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    const n = (on + d + tabs.length) % tabs.length; setOn(n); refs.current[n]?.focus();
  };
  return (
    <div className="sec wrap">
      <SecHead title="Shop the collection" side={<Go to={t.to} cat={t.cat} q={t.q} className="link">View all</Go>} />
      <div className="tabs" role="tablist" aria-label="Collections" onKeyDown={keys}>
        {tabs.map((x, i) => (
          <button key={x.key} ref={el => { refs.current[i] = el; }} role="tab" id={`tab-${x.key}`} aria-selected={i === on} aria-controls="tabpanel"
            tabIndex={i === on ? 0 : -1} className={`chip ${i === on ? 'on' : ''}`} onClick={() => setOn(i)}>{x.label}</button>
        ))}
      </div>
      <div className="grid4" role="tabpanel" id="tabpanel" aria-labelledby={`tab-${t.key}`}>
        {t.list.map(p => <ProductCard key={p.id} p={p} />)}
      </div>
    </div>
  );
}

/** New arrivals: 4 pieces (one row), opening 4 more at a time up to 24, then points to the full shop list. */
function NewArrivals({ list }: { list: Product[] }) {
  const [n, setN] = useState(4);
  const cap = Math.min(list.length, 24);
  if (!list.length) return null;
  return (
    <div className="sec wrap">
      <SecHead title="New arrivals" intro="Our latest pieces." side={<Go to="shop" cat="All" q="sort=new" className="link">View all</Go>} />
      <div className="grid4">{list.slice(0, Math.min(n, cap)).map(p => <ProductCard key={p.id} p={p} />)}</div>
      {(n < cap || list.length > cap) && <div className="more-row">
        {n < cap
          ? <button className="btn btn-line" onClick={() => setN(v => v + 4)}>Show more</button>
          : <Go to="shop" cat="All" q="sort=new" className="btn btn-line">View all new arrivals</Go>}
      </div>}
    </div>
  );
}

export default function Home({ banners: published = [] }: { banners?: Banner[] }) {
  const { products } = useStore();
  // ?preview=banners shows banners saved as drafts in the admin, before they are published.
  const [banners, setBanners] = useState<Banner[]>(published);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('preview') !== 'banners') return;
    fetch('/api/aaromaley/banners?preview=1', { headers: { Accept: 'application/json' } })
      .then(r => (r.ok ? r.json() : null)).then(b => { if (Array.isArray(b) && b.length) setBanners(b); }).catch(() => {});
  }, []);
  // TEMPORARY: /?promo=reels shows three founder reels in place of the banner (for recording a video).
  const [promo, setPromo] = useState(false);
  useEffect(() => { setPromo(new URLSearchParams(window.location.search).get('promo') === 'reels'); }, []);
  const sku = (s?: string) => products.find(p => p.sku === s && p.images.length);
  // Photo spots: a chosen piece if it exists, else real pieces from the catalogue (never left empty).
  const shown = products.filter(p => p.images.length);
  const hero = sku('AAR-012') ?? shown[0], craft = sku('AAR-023') ?? shown[1] ?? shown[0];
  const bridal = sku('AAR-007') ?? shown.find(p => p.bridal) ?? shown[2] ?? shown[0];

  const data = useMemo(() => {
    // Each photo tile shows a different piece where the catalogue allows it.
    const used = new Set<number>([hero?.id, craft?.id, bridal?.id].filter((x): x is number => !!x));
    const take = (preferred: Product | undefined, list: Product[]) => {
      const p = (preferred && !used.has(preferred.id) ? preferred : undefined) ?? topPiece(list.filter(x => !used.has(x.id))) ?? topPiece(list);
      if (p) used.add(p.id);
      return p;
    };
    const stories = STORY_TILES.map(t => {
      const list = t.pick(products);
      return { ...t, n: list.length, p: take(products.find(p => p.sku === t.sku && p.images.length), list) };
    }).filter(t => t.n > 0);
    const categories = CATEGORY_TILES.map(([label, cat]) => {
      const list = products.filter(p => p.cat === cat);
      return { label, cat, n: list.length, p: take(undefined, list) };
    }).filter(c => c.n > 0);
    // Up to five best-rated pieces per band with photos, preferring ones not already shown in the tiles above.
    const prices: PriceTileData[] = PRICE_TILES.map(t => {
      const list = products.filter(p => p.price >= (t.min ?? 0) && p.price <= (t.max ?? Infinity));
      const ranked = list.filter(p => p.images.length).sort((a, b) => score(b) - score(a));
      const items = [...ranked.filter(p => !used.has(p.id)), ...ranked.filter(p => used.has(p.id))].slice(0, 5);
      if (items[0]) used.add(items[0].id);
      return { label: t.label, n: list.length, items, q: [t.min ? `min=${t.min}` : '', t.max ? `max=${t.max}` : ''].filter(Boolean).join('&') };
    }).filter(t => t.n > 0);
    const occasions = OCCASION_TILES.map(t => {
      const list = t.occ ? products.filter(p => p.occ.includes(t.occ!)) : t.pick ? t.pick(products) : products;
      return { ...t, n: list.length, p: take(products.find(p => p.sku === t.sku && p.images.length), list) };
    }).filter(o => o.n > 0);
    // Family order puts Kanchipuram silk in the feature tile; the smallest families drop off past seven.
    const fabrics = fabricGroups(products).slice(0, 7).map(g => ({ ...g, p: take(undefined, g.items) }));
    const ranked = [...products].sort((a, b) => Number(b.tag === 'Bestseller') - Number(a.tag === 'Bestseller') || score(b) - score(a));
    const best = ranked.filter(p => p.images.length).slice(0, 10);
    const top4 = (l: Product[]) => [...l].sort((a, b) => score(b) - score(a)).slice(0, 4);
    const under = PRICE_BANDS[1] ?? 4999;
    const tabs = [
      { key: 'new', label: 'New in', list: top4(products.filter(p => p.tag === 'New')), to: 'shop', cat: 'All', q: 'sort=new' },
      { key: 'best', label: 'Bestsellers', list: ranked.slice(0, 4), to: 'shop', cat: 'All', q: 'sort=pop' },
      { key: 'under', label: `Under ${fmt(under)}`, list: top4(products.filter(p => p.price <= under)), to: 'shop', cat: 'All', q: `max=${under}` },
      { key: 'jewel', label: 'Jewellery', list: top4(products.filter(p => p.cat === 'Jewellery')), to: 'shop', cat: 'Jewellery' },
    ].filter(t => t.list.length);
    // Pieces tagged New first, then the most recently added (higher id = added later).
    const fresh = products.filter(p => p.images.length).sort((a, b) => Number(b.tag === 'New') - Number(a.tag === 'New') || b.id - a.id);
    return { stories, categories, prices, occasions, fabrics, best, tabs, fresh };
  }, [products, hero, craft, bridal]);

  const [feat, ...rest] = data.fabrics;

  return (
    <section className="screen" data-screen="home">
      {promo ? <PromoReels /> : banners.length > 0 && <HeroSlider banners={banners} />}
      <div className="wrap h-top">
        {banners.length === 0 && <div className="h-hero">
          <div className="h-hero-text">
            <h1><span>Wear elegance.</span><span className="gold-line">Live grace.</span></h1>
            <p>Tissue silks, Banarasi, Narayanpet and Kanchi cottons, and bridal stone-work sarees, each chosen by hand.</p>
            <Go to="shop" cat="All" className="btn btn-wine">Shop the collection</Go>
          </div>
          <div className="h-hero-photo">{hero && <ProductImage p={hero} eager />}</div>
        </div>}
        {/* On narrower screens the row runs sideways on a loop (the second copy only fills the loop). */}
        <div className="trust" role="region" aria-label="Shopping with Aaromaley">
          <ul className="trust-track">
            {TRUST.map(([ic, t]) => <li key={ic}><Icon n={ic} s={20} />{t}</li>)}
            {TRUST.map(([ic, t]) => <li key={"dup-" + ic} className="dup" aria-hidden="true"><Icon n={ic} s={20} />{t}</li>)}
          </ul>
        </div>
      </div>

      <NewArrivals list={data.fresh} />

      {data.stories.length > 0 && <div className="sec wrap">
        <SecHead title="Find your saree" side={<Go to="shop" cat="All" className="link">View all</Go>} />
        <div className="occ story-tiles">
          {data.stories.map(s => (
            <Go key={s.label} to="shop" cat={s.cat} q={s.q} className="occ-tile st-tile" ariaLabel={`${s.label}: ${s.line}, ${pieces(s.n)}`}>
              {s.p && <ProductImage p={s.p} />}
              <span className="glass"><b>{s.label}</b><span>{s.line}</span></span>
            </Go>
          ))}
        </div>
      </div>}

      {data.categories.length > 0 && <div className="sec wrap">
        <SecHead title="Shop by category" side={<Go to="shop" cat="All" className="link">View all</Go>} />
        <div className="cat-tiles">
          {data.categories.map(c => (
            <Go key={c.cat} to="shop" cat={c.cat} className="occ-tile" ariaLabel={`${c.label}, ${pieces(c.n)}`}>
              {c.p && <ProductImage p={c.p} />}
              <span className="glass">{c.label}</span>
            </Go>
          ))}
        </div>
      </div>}

      {data.prices.length > 0 && <div className="sec wrap">
        <SecHead title="Shop by price" side={<Go to="shop" cat="All" q="sort=low" className="link">View all</Go>} />
        <div className={`price-tiles n${data.prices.length}`}>
          {data.prices.map((t, k) => <PriceTile key={t.label} t={t} delay={800 + k * 750} />)}
        </div>
      </div>}

      {data.occasions.length > 0 && <div className="sec wrap">
        <SecHead title="Shop by occasion" side={<Go to="shop" cat="All" className="link">View all</Go>} />
        <div className="occ">
          {data.occasions.map(o => (
            <Go key={o.label} to={o.to} cat={o.cat} q={o.q} className="occ-tile" ariaLabel={`${o.label}, ${pieces(o.n)}`}>
              {o.p && <ProductImage p={o.p} />}
              <span className="glass">{o.label}</span>
            </Go>
          ))}
        </div>
      </div>}

      {data.best.length > 0 && <div className="sec wrap"><Row list={data.best} label="Bestsellers" /></div>}

      {feat && <div className="sec wrap">
        <SecHead title="Every weave has its own story" intro="Shimmering tissue silk, Banarasi zari, and soft Narayanpet, silk cotton and Kanchi cotton. Start with the fabric." />
        <div className={`weaves r${rest.length}`}>
          <Go to="shop" cat="All" q={feat.q} className="wv wv-feat" ariaLabel={`${feat.label}, ${pieces(feat.n)}`}>
            {feat.p && <ProductImage p={feat.p} />}
            <span className="glass glass-lg"><b>{feat.label}</b><span>{pieces(feat.n)}</span></span>
          </Go>
          {rest.map(g => (
            <Go key={g.label} to="shop" cat="All" q={g.q} className="wv" ariaLabel={`${g.label}, ${pieces(g.n)}`}>
              {g.p && <ProductImage p={g.p} />}
              <span className="glass"><b>{g.label}</b><span>{pieces(g.n)}</span></span>
            </Go>
          ))}
        </div>
      </div>}

      <WatchAndBuy renderHead={side => <SecHead title="Watch and buy" intro="Straight from our Instagram. Tap a reel to watch it with sound." side={side} />} />

      <Collections tabs={data.tabs} />

      <div className="h-bridal on-dark">
        {bridal && <div className="h-bridal-photo"><ProductImage p={bridal} /></div>}
        <div className="wrap h-bridal-in">
          <h2>The bridal edit</h2>
          <p>Stone-work bridal sarees in soft, graceful shades, chosen with a personal stylist on a free video call.</p>
          <div className="row h-bridal-btns">
            <Go to="bridal" className="btn btn-gold">Book a styling session</Go>
            <Go to="shop" cat="Bridal" className="btn btn-line">Shop the bridal edit</Go>
          </div>
        </div>
      </div>

      <div className="sec wrap">
        <div className="story soft">
          <div className="story-text">
            <h2 className="h2">From the loom to your wardrobe</h2>
            <span className="zari" aria-hidden="true" />
            <div className="story-list">{CRAFT.map(([t, d]) => <div key={t}><b>{t}</b><p>{d}</p></div>)}</div>
          </div>
          <div className="story-photo">{craft && <ProductImage p={craft} />}</div>
        </div>
      </div>

      {/* Message from our founder (H6). Photo: public/brand/founder-suja.jpg. Words drafted 7 Dec 2026 for Suja to approve. */}
      <div className="sec wrap">
        <div className="founder soft">
          <div className="founder-photo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/founder-suja.jpg" alt="Suja, founder of Aaromaley Boutique, in a lavender cotton saree" loading="lazy" width={960} height={1200} />
          </div>
          <div className="founder-text">
            <p className="eyebrow">A note from our founder</p>
            <h2 className="h2">Every saree, chosen by hand</h2>
            <span className="zari" aria-hidden="true" />
            <p>Vanakkam! I&rsquo;m Suja. Aaromaley began with a simple love: the joy of draping a saree that feels just right.</p>
            <p>I choose every piece you see here myself, and check the colour, the weave and the finish, so what reaches you is the saree you fell in love with.</p>
            <p>A festival, a wedding, or an ordinary day that deserves a little grace: I hope you find a saree here that feels like it was waiting for you. Thank you for letting Aaromaley be part of your story.</p>
            <p className="founder-sign">Suja<span>Founder, Aaromaley Boutique</span></p>
          </div>
        </div>
      </div>

      <div className="wrap closing">
        <p>Every saree is woven for someone. Find yours.</p>
        <Go to="shop" cat="Sarees" className="link">Shop sarees</Go>
      </div>
    </section>
  );
}
