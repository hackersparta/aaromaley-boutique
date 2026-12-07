import type { Product } from './types';

export const fmt = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
export const offP = (p: Product) => Math.round((1 - p.price / p.mrp) * 100);
export const sizesOf = (p: Product) => p.cat === 'Sarees' ? ['32', '34', '36', '38', '40', '42'] : p.cat === 'Jewellery' ? ['One size'] : ['XS', 'S', 'M', 'L', 'XL'];
export const defSize = (p: Product) => p.cat === 'Sarees' ? '36' : p.cat === 'Jewellery' ? 'One size' : 'M';
export const colourName = (p: Product) => p.name.split('–')[1]?.trim() || p.tone;

export const TONES: Record<string, string> = { Red: '#8E2A38', Green: '#3F7A5E', Pink: '#E4A9B5', Purple: '#7E5576', Blue: '#22577A', Ivory: '#EFE6DA', Yellow: '#D8A23B', Gold: '#C9A46A', Silver: '#B9BDC3', Brown: '#7A4E2D', Black: '#1F1F1F' };
export const CAT_SLUGS: Record<string, string> = { sarees: 'Sarees', lehengas: 'Lehengas', kurtis: 'Kurtis', 'co-ords': 'Co-ords', jewellery: 'Jewellery', bridal: 'Bridal' };
export const CATS = ['All', 'Sarees', 'Lehengas', 'Kurtis', 'Co-ords', 'Jewellery'];
export const OCCASIONS = ['Wedding', 'Festive', 'Party', 'Everyday'];
export const FREE_SHIPPING_FROM = 1499;
// Must match the server: AAROMALEY_COD_FEE and the "₹22 off for paying online" cart rule.
export const COD_FEE = 40;
export const ONLINE_DISCOUNT = 22;
// Multi-buy (Bagisto cart rules "Buy 2, save 5%" and "Buy 3 or more, save 10%"). Not combined with AAROMALEY10.
export const MULTI_BUY = [{ qty: 2, pct: 5 }, { qty: 3, pct: 10 }] as const;
/** The multi-buy tier a bag of `qty` pieces reaches (null below 2 pieces). */
export const multiBuyTier = (qty: number) => [...MULTI_BUY].reverse().find(t => qty >= t.qty) ?? null;
// Razorpay public key id (safe in the browser); the secret stays on the server.
export const RAZORPAY_KEY_ID = 'rzp_live_U2tNYAbtTPz7VA';
/** Price ceilings (incl. GST) used by the "Shop by price" menu, the home collection tabs and footer links. */
export const PRICE_BANDS = [1000, 1299, 1499]; // fits today's ₹850–₹1,499 range; was [2999, 4999, 9999] (TASKS.md: restore when pricier pieces arrive)
export const SORTS = ['pop', 'new', 'low', 'high', 'rating'];

/**
 * Fabric families for "Shop by fabric" (header menu and the home mosaic). The catalogue has many exact fabric
 * values; each family gathers the ones that match, first match wins. Jewellery materials are left out.
 */
const FABRIC_FAMILIES: [label: string, test: RegExp][] = [
  ['Tissue silk', /tissue/i], ['Kanchipuram silk', /kanchipuram/i], ['Banarasi', /banarasi/i], ['Silk cotton', /silk cotton/i], ['Chanderi', /chanderi/i],
  ['Paithani, Mysore and ikat silk', /paithani|mysore|ikat/i], ['Organza', /organza/i], ['Georgette and chiffon', /georgette|chiffon/i],
  ['Cotton and handloom', /cotton/i], ['Linen', /linen/i],
];
export type FabricGroup = { label: string; fabs: string[]; n: number; q: string; items: Product[] };
export function fabricGroups(products: Product[]): FabricGroup[] {
  const groups = FABRIC_FAMILIES.map(([label]) => ({ label, fabs: [] as string[], items: [] as Product[] }));
  for (const p of products) {
    if (p.cat === 'Jewellery' || !p.fab) continue;
    const i = FABRIC_FAMILIES.findIndex(([, t]) => t.test(p.fab));
    if (i < 0) continue;
    groups[i].items.push(p);
    if (!groups[i].fabs.includes(p.fab)) groups[i].fabs.push(p.fab);
  }
  return groups.filter(g => g.items.length).map(g => ({ ...g, n: g.items.length, q: 'fabric=' + g.fabs.map(encodeURIComponent).join(',') }));
}

/** The best-loved piece with a photo: most reviews times rating. */
export const topPiece = (list: Product[]) => list.filter(p => p.images.length).sort((a, b) => b.n * b.r - a.n * a.r)[0];
export const pieces = (n: number) => `${n} ${n === 1 ? 'piece' : 'pieces'}`;

/** Shop filters read from the URL: ?occasion=Wedding,Festive&fabric=Linen&min=3000&max=4999&sort=low */
export type ShopParams = { occasion: string[]; fabric: string[]; min: number | null; max: number | null; sort: string; q: string; key: string };

export function parseShopParams(sp: Record<string, string | string[] | undefined>): ShopParams {
  const one = (k: string) => { const v = sp[k]; return (Array.isArray(v) ? v[0] : v) ?? ''; };
  const list = (k: string) => one(k).split(',').map(s => s.trim()).filter(Boolean);
  const occasion = list('occasion').map(o => OCCASIONS.find(x => x.toLowerCase() === o.toLowerCase())).filter((o): o is string => !!o);
  const fabric = list('fabric');
  const n = parseInt(one('max'), 10);
  const max = Number.isFinite(n) && n > 0 ? n : null;
  const lo = parseInt(one('min'), 10);
  const min = Number.isFinite(lo) && lo > 0 ? lo : null;
  const sort = SORTS.includes(one('sort')) ? one('sort') : 'pop';
  const q = one('q').trim().slice(0, 60);
  return { occasion, fabric, min, max, sort, q, key: [occasion.join(','), fabric.join(','), min ?? '', max ?? '', sort, q].join('|') };
}

/** Bagisto's state codes for India (country_states, country_code = IN). */
export const INDIA_STATES: Record<string, string> = {
  AN: 'Andaman and Nicobar Islands', AP: 'Andhra Pradesh', AR: 'Arunachal Pradesh', AS: 'Assam', BR: 'Bihar', CH: 'Chandigarh',
  CT: 'Chhattisgarh', DN: 'Dadra and Nagar Haveli', DD: 'Daman and Diu', DL: 'Delhi', GA: 'Goa', GJ: 'Gujarat', HR: 'Haryana',
  HP: 'Himachal Pradesh', JK: 'Jammu and Kashmir', JH: 'Jharkhand', KA: 'Karnataka', KL: 'Kerala', LD: 'Lakshadweep',
  MP: 'Madhya Pradesh', MH: 'Maharashtra', MN: 'Manipur', ML: 'Meghalaya', MZ: 'Mizoram', NL: 'Nagaland', OR: 'Odisha',
  PY: 'Puducherry', PB: 'Punjab', RJ: 'Rajasthan', SK: 'Sikkim', TN: 'Tamil Nadu', TG: 'Telangana', TR: 'Tripura',
  UP: 'Uttar Pradesh', UT: 'Uttarakhand', WB: 'West Bengal',
};
