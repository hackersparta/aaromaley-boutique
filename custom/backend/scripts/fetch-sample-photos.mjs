// Downloads openly licensed sample product photos from Wikimedia Commons.
// Usage (host): NODE_USE_SYSTEM_CA=1 node custom/backend/scripts/fetch-sample-photos.mjs [--force]
// Writes custom/backend/seed-photos/{SKU}-{1,2,3}.jpg and credits.json (author, licence, source page
// for every file). Only licences that allow commercial use are kept: CC0, public domain, CC BY, CC BY-SA.
// These are stand-ins for development; replace them with your own product photos before launch.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const catalog = JSON.parse(readFileSync(join(here, '../database/seeders/data/catalog.json'), 'utf8'));
const outDir = join(here, '../seed-photos');
const creditsFile = join(outDir, 'credits.json');
const force = process.argv.includes('--force');
const PER_PRODUCT = 3;
const UA = 'AaromaleySampleData/1.0 (development sample catalog)';
mkdirSync(outDir, { recursive: true });

// Commons searches per product, most specific first.
const QUERIES = {
  'AAR-001': ['Kanchipuram silk saree', 'red silk saree'], 'AAR-002': ['Banarasi saree', 'green silk saree'],
  'AAR-003': ['organza saree', 'pink saree'], 'AAR-004': ['green kurti', 'salwar kameez'],
  'AAR-005': ['purple lehenga', 'mirror work lehenga', 'lehenga choli'], 'AAR-006': ['Paithani saree', 'Paithani'],
  'AAR-007': ['Kanjivaram saree bride', 'South Indian bride saree'], 'AAR-008': ['white kurta women', 'linen kurta'],
  'AAR-009': ['yellow cotton saree', 'handloom saree'], 'AAR-010': ['chiffon saree', 'printed saree'],
  'AAR-011': ['jhumka', 'temple jewellery earrings'], 'AAR-012': ['bridal lehenga', 'pink lehenga'],
  'AAR-013': ['yellow silk saree', 'Kanchipuram saree'], 'AAR-014': ['blue Banarasi saree', 'blue saree'],
  'AAR-015': ['Chanderi saree', 'Chanderi'], 'AAR-016': ['Mysore silk saree', 'red saree'],
  'AAR-017': ['Kerala kasavu saree', 'set saree Kerala'], 'AAR-018': ['Kota doria saree', 'pink cotton saree'],
  'AAR-019': ['Pochampally ikat saree', 'ikat saree'], 'AAR-020': ['red bridal lehenga', 'Indian bride lehenga'],
  'AAR-021': ['yellow lehenga', 'gota patti'], 'AAR-022': ['blue lehenga', 'lehenga'],
  'AAR-023': ['chikankari kurta', 'chikankari'], 'AAR-024': ['anarkali suit', 'anarkali dress'],
  'AAR-025': ['block print kurta', 'indigo block print'], 'AAR-026': ['pink salwar kameez', 'silk salwar suit'],
  'AAR-027': ['bandhani dress', 'bandhani'], 'AAR-028': ['women kurta palazzo', 'Indian ethnic wear women'],
  'AAR-029': ['green salwar suit', 'green kurta women'], 'AAR-030': ['purple kurta', 'purple salwar kameez'],
  'AAR-031': ['temple jewellery necklace', 'South Indian gold necklace'], 'AAR-032': ['bangles Indian gold', 'kemp jewellery'],
  'AAR-033': ['polki necklace', 'kundan choker'], 'AAR-034': ['maang tikka', 'maang tika'],
  'AAR-035': ['oxidised silver jhumka', 'silver jhumka', 'silver earrings India'], 'AAR-036': ['kundan necklace', 'Indian bridal necklace'],
};
const FALLBACK = { sarees: 'saree', lehengas: 'lehenga', kurtis: 'salwar kameez', 'co-ords': 'kurta women', jewellery: 'Indian jewellery' };
const OK_LICENCE = /^(cc0|public domain|pd|cc[ -]by(-sa)?[ -]\d)/i;

const strip = html => (html ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Wikimedia rate-limits bursts (HTTP 429) and the proxy can drop connections: back off and retry.
async function get(url) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (res.status !== 429 && res.status < 500) return res;
      if (attempt >= 5) return res;
    } catch (e) {
      if (attempt >= 5) throw e;
    }
    await sleep(4000 * 2 ** attempt);
  }
}

async function search(q) {
  const url = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({
    action: 'query', format: 'json', generator: 'search', gsrsearch: `${q} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '40',
    prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '960',
  });
  const data = await (await get(url)).json();
  return Object.values(data.query?.pages ?? {})
    .sort((a, b) => a.index - b.index)
    .map(p => ({ title: p.title, info: p.imageinfo?.[0] }))
    .filter(({ info }) => info && /jpeg|png/.test(info.mime) && info.width >= 600)
    .filter(({ info }) => { const r = info.height / info.width; return r >= 0.75 && r <= 2.2; })
    .map(({ title, info }) => {
      const m = info.extmetadata ?? {};
      return {
        title, thumb: info.thumburl, page: info.descriptionurl,
        licence: strip(m.LicenseShortName?.value), licenceUrl: m.LicenseUrl?.value ?? '',
        author: strip(m.Artist?.value) || 'Unknown', restricted: strip(m.Restrictions?.value),
      };
    })
    .filter(c => OK_LICENCE.test(c.licence) && !/trademark|personality/i.test(c.restricted) && !/trademark|logo/i.test(c.title));
}

const credits = existsSync(creditsFile) && !force ? JSON.parse(readFileSync(creditsFile, 'utf8')) : {};
// Never reuse a photo across products, nor one rejected by curate-sample-photos.mjs.
const rejectedFile = join(outDir, 'rejected.json');
const used = new Set([...Object.values(credits).flat().map(c => c.source), ...(existsSync(rejectedFile) ? JSON.parse(readFileSync(rejectedFile, 'utf8')) : [])]);
let downloaded = 0;

for (const p of catalog.products) {
  if (!force && p.sku in credits) continue; // already fetched (and possibly curated)
  const picked = [];
  for (const q of [...(QUERIES[p.sku] ?? []), FALLBACK[p.cat]]) {
    if (picked.length >= PER_PRODUCT) break;
    for (const c of await search(q)) {
      if (picked.length >= PER_PRODUCT) break;
      if (!used.has(c.page)) { picked.push({ ...c, query: q }); used.add(c.page); }
    }
    await sleep(400);
  }
  credits[p.sku] = [];
  for (const [i, c] of picked.entries()) {
    const file = `${p.sku}-${i + 1}.${/\.png$/i.test(c.thumb) ? 'png' : 'jpg'}`;
    const res = await get(c.thumb);
    if (!res.ok) { console.log('skip', res.status, c.thumb); continue; }
    writeFileSync(join(outDir, file), Buffer.from(await res.arrayBuffer()));
    credits[p.sku].push({ file, title: c.title.replace(/^File:/, ''), author: c.author, licence: c.licence, licenceUrl: c.licenceUrl, source: c.page, query: c.query });
    downloaded++;
    await sleep(1500);
  }
  console.log(`${p.sku} ${p.name}: ${credits[p.sku].length} photos (${[...new Set(credits[p.sku].map(c => c.query))].join(' / ')})`);
  writeFileSync(creditsFile, JSON.stringify(credits, null, 2) + '\n');
}
console.log(`${downloaded} photos downloaded to ${outDir}`);
