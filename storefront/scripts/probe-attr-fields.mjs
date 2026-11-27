// Finds which fields product.attributeValues nodes accept (node scripts/probe-attr-fields.mjs).
import { readFileSync } from 'node:fs';

const env = Object.fromEntries(readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
  .split(/\r?\n/).filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const gql = query => fetch(env.BAGISTO_GRAPHQL_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-STOREFRONT-KEY': env.BAGISTO_STOREFRONT_KEY }, body: JSON.stringify({ query }) }).then(r => r.json());

const candidates = ['id', '_id', 'value', 'textValue', 'integerValue', 'booleanValue', 'floatValue', 'dateValue', 'jsonValue', 'locale', 'channel', 'attributeId', 'code', 'attribute { code type }'];
const ok = [];
for (const f of candidates) {
  const r = await gql(`{ product(sku: "AAR-001") { attributeValues(first: 1) { edges { node { ${f} } } } } }`);
  if (!r.errors) ok.push(f);
}
console.log('attributeValue fields:', ok.join(', '));
const r = await gql(`{ product(sku: "AAR-001") { attributeValues(first: 60) { edges { node { ${ok.join(' ')} } } } } }`);
const rows = r.data.product.attributeValues.edges.map(e => e.node);
console.log(rows.length, 'values; sample:', JSON.stringify(rows.filter(x => /color|size|name|price/.test(JSON.stringify(x))).slice(0, 4)));
