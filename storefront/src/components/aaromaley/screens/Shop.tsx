'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Slider } from '@/components/ui/slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { CATS, fmt, OCCASIONS, pieces, TONES, topPiece, type ShopParams } from '@/lib/format';
import { useStore } from '@/lib/store';
import type { Product } from '@/lib/types';
import { Icon, ProductCard, ProductImage } from '../brand';
import { Crumbs } from '../layout';
import { WatchAndBuy } from '../Reels';
import type { Reel } from '@/lib/reels';

const enc = (v: string[]) => v.map(encodeURIComponent).join(',');
/** One line under the category title in the banner. */
const BLURB: Record<string, string> = {
  All: 'Handwoven sarees, lehengas, kurtis, co-ords and jewellery, chosen from weavers across India.',
  Sarees: 'Kanchipuram, Banarasi, Paithani and everyday handloom, each with its blouse piece.',
  Lehengas: 'Lehengas for the wedding, the sangeet and every festive evening in between.',
  Kurtis: 'Kurtas and kurta sets in cotton, chikankari and silk, for work days and festive ones.',
  'Co-ords': 'Easy two-piece sets in linen, cotton and silk blends.',
  Jewellery: 'Temple, kundan and oxidised pieces to finish the look.',
  Bridal: 'Heirloom silks, lehengas and jewellery for the wedding day.',
};

export default function Shop({ cat, init }: { cat: string; init?: ShopParams }) {
  const { products, go } = useStore();
  const maxPrice = Math.max(1000, ...products.map(p => p.price));
  const MAXP = Math.ceil(maxPrice / 1000) * 1000;
  // Initial filters come from the URL (?occasion=, ?fabric=, ?max=, ?sort=) so links can be shared.
  const [fab, setFab] = useState<string[]>(() => [...new Set((init?.fabric ?? [])
    .map(f => products.find(p => p.fab.toLowerCase() === f.toLowerCase())?.fab).filter((f): f is string => !!f))]);
  const [occ, setOcc] = useState<string[]>(init?.occasion ?? []);
  const [tone, setTone] = useState('');
  const [maxP, setMaxP] = useState(init?.max && init.max < MAXP ? init.max : MAXP);
  const [minP, setMinP] = useState(init?.min ?? 0); // "from" price (?min=), set by the homepage price tiles
  const [sort, setSort] = useState(init?.sort ?? 'pop');
  const [text, setText] = useState(init?.q ?? ''); // search words from the search box (?q=)
  const [sheet, setSheet] = useState(false);
  const [allFabs, setAllFabs] = useState(false);

  // Keep the address bar in step with the filters (debounced, as the price slider fires on every step).
  useEffect(() => {
    const t = window.setTimeout(() => {
      const q = [
        occ.length ? `occasion=${enc(occ)}` : '', fab.length ? `fabric=${enc(fab)}` : '',
        minP > 0 ? `min=${minP}` : '', maxP < MAXP ? `max=${maxP}` : '', sort !== 'pop' ? `sort=${sort}` : '', text ? `q=${encodeURIComponent(text)}` : '',
      ].filter(Boolean).join('&');
      const url = window.location.pathname + (q ? '?' + q : '');
      if (url !== window.location.pathname + window.location.search) window.history.replaceState(null, '', url);
    }, 300);
    return () => window.clearTimeout(t);
  }, [occ, fab, minP, maxP, sort, MAXP, text]);

  // Reels of this category's pieces come first in the "Watch and buy" row (C13).
  const catIds = useMemo(() => new Set(products.filter(p => cat === 'All' || p.cat === cat || (cat === 'Bridal' && p.bridal)).map(p => p.id)), [products, cat]);
  const prefer = useCallback((r: Reel) => cat !== 'All' && r.productIds.some(id => catIds.has(id)), [cat, catIds]);
  const base = useMemo(() => products.filter(p => cat === 'All' || p.cat === cat || (cat === 'Bridal' && p.bridal)), [products, cat]);
  const list = useMemo(() => {
    const words = text.toLowerCase();
    const l = base.filter(p => (!fab.length || fab.includes(p.fab)) && (!tone || p.tone === tone) && (!occ.length || p.occ.some(o => occ.includes(o))) && p.price >= minP && p.price <= maxP
      && (!words || (p.name + ' ' + p.fab + ' ' + p.cat + ' ' + p.occ.join(' ')).toLowerCase().includes(words)));
    const so: Record<string, (a: Product, b: Product) => number> = {
      low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price, rating: (a, b) => b.r - a.r,
      new: (a, b) => Number(b.tag === 'New') - Number(a.tag === 'New'), pop: (a, b) => b.n - a.n,
    };
    return [...l].sort(so[sort]);
  }, [base, fab, tone, occ, minP, maxP, sort, text]);

  const clear = () => { setFab([]); setOcc([]); setTone(''); setMinP(0); setMaxP(MAXP); setText(''); };
  const toggle = (arr: string[], set: (v: string[]) => void, v: string) => set(arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v]);
  const fabCount = (x: string) => base.filter(p => p.fab === x).length;
  // Most-stocked fabrics first; the long tail stays behind 'Show all'.
  const fabs = [...new Set(base.map(p => p.fab).filter(Boolean))].sort((a, b) => fabCount(b) - fabCount(a));
  const FAB_LIMIT = 6;
  const shownFabs = allFabs ? fabs : fabs.filter((x, i) => i < FAB_LIMIT || fab.includes(x));
  const tones = [...new Set(base.map(p => p.tone).filter(Boolean))];
  const chips: [string, () => void][] = [
    ...(text ? [[`“${text}”`, () => setText('')] as [string, () => void]] : []),
    ...(minP > 0 ? [[`From ${fmt(minP)}`, () => setMinP(0)] as [string, () => void]] : []),
    ...(maxP < MAXP ? [[`Under ${fmt(maxP)}`, () => setMaxP(MAXP)] as [string, () => void]] : []),
    ...fab.map(x => [x, () => toggle(fab, setFab, x)] as [string, () => void]),
    ...(tone ? [[tone, () => setTone('')] as [string, () => void]] : []),
    ...occ.map(x => [x, () => toggle(occ, setOcc, x)] as [string, () => void]),
  ];
  const title = cat === 'All' ? 'All collections' : cat;
  const banner = topPiece(base.filter(p => p.cat !== 'Jewellery').length ? base.filter(p => p.cat !== 'Jewellery') : base);

  const filters = (
    <>
      <div className="fgroup"><h4>Price</h4>
        <Slider value={[maxP]} min={1000} max={MAXP} step={500} onValueChange={v => setMaxP(v[0])} aria-label="Maximum price" />
        <div className="row between sm muted" style={{ marginTop: 10 }}><span>₹1,000</span><b style={{ color: 'var(--ink)' }}>{maxP >= MAXP ? 'Any price' : 'Up to ' + fmt(maxP)}</b></div>
      </div>
      {fabs.length > 0 && <div className="fgroup"><h4>Fabric</h4>
        {shownFabs.map((x, i) => <label key={x} className="opt" htmlFor={'fab' + i}><Checkbox id={'fab' + i} checked={fab.includes(x)} onCheckedChange={() => toggle(fab, setFab, x)} />{x}<em>{fabCount(x)}</em></label>)}
        {fabs.length > FAB_LIMIT && <button className="link sm" style={{ marginTop: 6 }} onClick={() => setAllFabs(!allFabs)}>{allFabs ? 'Show fewer' : `Show all ${fabs.length} fabrics`}</button>}
      </div>}
      {tones.length > 0 && <div className="fgroup"><h4>Colour</h4><div className="tones">
        {tones.map(t => <button key={t} className={`tone ${tone === t ? 'on' : ''}`} style={{ background: TONES[t] ?? '#ccc' }} aria-label={t} aria-pressed={tone === t} title={t} onClick={() => setTone(tone === t ? '' : t)} />)}
      </div></div>}
      <div className="fgroup"><h4>Occasion</h4>
        {OCCASIONS.map((o, i) => <label key={o} className="opt" htmlFor={'occ' + i}><Checkbox id={'occ' + i} checked={occ.includes(o)} onCheckedChange={() => toggle(occ, setOcc, o)} />{o}</label>)}
      </div>
      <button className="link" style={{ justifySelf: 'start' }} onClick={clear}>Clear all filters</button>
    </>
  );

  return (
    <section className="screen" data-screen="shop">
      <div className="wrap">
        <Crumbs items={[['Home', 'home'], [title]]} />
        <div className="shop-banner">
          {banner && <ProductImage p={banner} eager />}
          <div className="shop-banner-card">
            <h1>{title}</h1>
            <p>{BLURB[cat] ?? BLURB.All}</p>
            <p className="shop-count" role="status">{pieces(list.length)}</p>
          </div>
        </div>
        <WatchAndBuy className="shop-reels" prefer={prefer}
          renderHead={side => <div className="sh"><div><h2 className="h2">Watch and buy</h2><span className="zari" aria-hidden="true" /></div><div className="sh-side">{side}</div></div>} />
        <div className="chips">{CATS.map(c => <button key={c} className={`chip ${c === cat ? 'on' : ''}`} onClick={() => go('shop', { cat: c })}>{c}</button>)}</div>
        <div className="shop-body">
          <aside className="filters soft only-d-block" aria-label="Filters"><h2 className="filters-h">Filters</h2>{filters}</aside>
          <div style={{ minWidth: 0 }}>
            <div className="toolbar soft">
              <button className="btn btn-line only-m" onClick={() => setSheet(true)}><Icon n="filter" s={16} /> Filters{chips.length ? ` (${chips.length})` : ''}</button>
              <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                {chips.map(([l, f]) => <button key={l} className="achip" onClick={f}>{l} <Icon n="x" s={14} /></button>)}
                {chips.length > 0 && <button className="link sm" onClick={clear}>Clear all</button>}
              </div>
              <div className="sort"><span>Sort</span>
                <Select value={sort} onValueChange={setSort}>
                  <SelectTrigger className="w-[190px] bg-white" aria-label="Sort products"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pop">Popularity</SelectItem><SelectItem value="new">New arrivals</SelectItem>
                    <SelectItem value="low">Price: low to high</SelectItem><SelectItem value="high">Price: high to low</SelectItem>
                    <SelectItem value="rating">Customer rating</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid3" key={list.map(p => p.id).join('-')}>
              {list.length ? list.map(p => <div key={p.id} className="fade-swap"><ProductCard p={p} /></div>) : (
                <div className="empty"><h3 className="h3">No pieces match these filters</h3><p className="muted">Try removing a filter or two.</p><button className="btn btn-line" onClick={clear}>Clear all filters</button></div>
              )}
            </div>
          </div>
        </div>
      </div>
      <Sheet open={sheet} onOpenChange={setSheet}>
        <SheetContent side="bottom" className="filter-sheet">
          <SheetHeader className="text-left"><SheetTitle className="h3">Filters</SheetTitle><SheetDescription className="sr-only">Narrow down the collection</SheetDescription></SheetHeader>
          <div className="filters-in">{filters}</div>
          <div className="sheet-foot">
            <button className="btn btn-line" onClick={clear} disabled={!chips.length}>Clear all</button>
            <button className="btn btn-wine" onClick={() => setSheet(false)}>Show {list.length} {list.length === 1 ? 'piece' : 'pieces'}</button>
          </div>
        </SheetContent>
      </Sheet>
    </section>
  );
}
