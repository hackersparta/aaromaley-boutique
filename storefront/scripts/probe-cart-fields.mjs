// Finds which cart item fields the API accepts (node scripts/probe-cart-fields.mjs).
import { readFileSync } from 'node:fs';

const env = Object.fromEntries(readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
  .split(/\r?\n/).filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
let token = null;
const gql = (query, variables = {}) => fetch(env.BAGISTO_GRAPHQL_URL, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-STOREFRONT-KEY': env.BAGISTO_STOREFRONT_KEY, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  body: JSON.stringify({ query, variables }),
}).then(r => r.json());

token = (await gql(`mutation { createCartToken(input: {}) { cartToken { cartToken } } }`)).data.createCartToken.cartToken.cartToken;
await gql(`mutation { createAddProductInCart(input: { productId: 3, quantity: 1 }) { addProductInCart { id } } }`);

const candidates = ['id', '_id', 'productId', 'name', 'sku', 'type', 'quantity', 'price', 'basePrice', 'total', 'baseTotal',
  'priceInclTax', 'totalInclTax', 'formattedPrice', 'formattedTotal', 'formattedPriceInclTax', 'formattedTotalInclTax',
  'discountAmount', 'taxAmount', 'taxPercent', 'baseImage', 'productUrlKey', 'urlKey', 'options', 'additional'];
const ok = [];
for (const f of candidates) {
  const r = await gql(`mutation { createReadCart(input: {}) { readCart { items { edges { node { ${f} } } } } } }`);
  if (!r.errors) ok.push(f);
}
console.log('cart item fields:', ok.join(', '));
const r = await gql(`mutation { createReadCart(input: {}) { readCart { items { edges { node { ${ok.join(' ')} } } } } } }`);
console.log(JSON.stringify(r.data.createReadCart.readCart.items.edges[0].node, null, 1));
