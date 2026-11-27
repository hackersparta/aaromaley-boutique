// Checks the seeded catalog through the public storefront API and the storefront pages (node scripts/check-catalog.mjs).
import { readFileSync } from 'node:fs';

const fileEnv = Object.fromEntries(readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
  .split(/\r?\n/).filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
// Environment variables win, so the same tests can run against another Bagisto (e.g. the 2.5 trial on 8091).
const pick = e => Object.fromEntries(['BAGISTO_GRAPHQL_URL', 'BAGISTO_STOREFRONT_KEY'].filter(k => e[k]).map(k => [k, e[k]]));
const env = { ...fileEnv, ...pick(process.env) };
const gql = query => fetch(env.BAGISTO_GRAPHQL_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-STOREFRONT-KEY': env.BAGISTO_STOREFRONT_KEY }, body: JSON.stringify({ query }) }).then(r => r.json());
const SITE = process.env.SITE ?? 'http://localhost:3000';
let failed = 0;
const check = (ok, label) => { console.log(ok ? 'ok  ' : 'FAIL', label); if (!ok) failed++; };

const all = await gql(`{ products(first: 100) { edges { node { sku urlKey images(first: 3) { edges { node { publicPath } } } } } } }`);
const nodes = all.data.products.edges.map(e => e.node);
check(nodes.length === 36, `36 products in API (got ${nodes.length})`);
check(nodes.every(n => n.images.edges.length >= 1), 'every product has images');

// `approvedReviews` returns every review in the store (bagisto-api bug); the storefront uses `reviews`.
const r = await gql(`{ product(sku: "AAR-013") { urlKey
  attributeValues(first: 80) { edges { node { value attribute { code } } } }
  reviews(first: 50) { totalCount edges { node { rating } } } } }`);
const p = r.data.product;
const attrs = Object.fromEntries(p.attributeValues.edges.map(e => [e.node.attribute.code, e.node.value]));
check(attrs.fabric && attrs.occasion && attrs.colour_family, `attributes: ${attrs.fabric} · ${attrs.occasion} · ${attrs.colour_family}`);
check(!('cost' in attrs), 'cost price not exposed');
check(p.reviews.totalCount >= 2 && p.reviews.totalCount <= 5, `AAR-013 has its own reviews (${p.reviews.totalCount})`);

const html = await fetch(`${SITE}/product/${p.urlKey}`).then(res => res.text());
check(html.includes(attrs.fabric), 'product page shows the fabric');
check(html.includes('Reviews') && new RegExp(`>${p.reviews.totalCount}(<!-- -->)? reviews<`).test(html), 'product page lists the reviews');

process.exit(failed ? 1 : 0);
