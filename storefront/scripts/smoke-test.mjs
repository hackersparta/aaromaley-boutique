// Storefront smoke test through the Next.js app (node scripts/smoke-test.mjs [baseUrl]).
// Browses pages, then runs a full guest order: add to bag → coupon → address → delivery → COD → order.
const BASE = process.argv[2] ?? 'http://localhost:3000';
let cookie = '';
async function call(path, body) {
  const res = await fetch(BASE + path, {
    method: body ? 'POST' : 'GET',
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  });
  const set = res.headers.getSetCookie?.() ?? [];
  for (const c of set) {
    const [kv] = c.split(';'); const [k] = kv.split('=');
    const jar = Object.fromEntries(cookie.split('; ').filter(Boolean).map(x => [x.split('=')[0], x]));
    if (/Max-Age=0|Expires=Thu, 01 Jan 1970/i.test(c)) delete jar[k]; else jar[k] = kv;
    cookie = Object.values(jar).join('; ');
  }
  const type = res.headers.get('content-type') ?? '';
  return { status: res.status, data: type.includes('json') ? await res.json() : await res.text() };
}
// Pick in-stock products from the store API (earlier test orders hold stock, so fixed ids run out).
import { readFileSync } from 'node:fs';
const fileEnv = Object.fromEntries(readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
  .split(/\r?\n/).filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
// Environment variables win, so the same tests can run against another Bagisto (e.g. the 2.5 trial on 8091).
const pick = e => Object.fromEntries(['BAGISTO_GRAPHQL_URL', 'BAGISTO_STOREFRONT_KEY'].filter(k => e[k]).map(k => [k, e[k]]));
const env = { ...fileEnv, ...pick(process.env) };
const catalog = (await fetch(env.BAGISTO_GRAPHQL_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-STOREFRONT-KEY': env.BAGISTO_STOREFRONT_KEY },
  body: JSON.stringify({ query: '{ products(first: 100) { edges { node { _id isSaleable categories(first: 3) { edges { node { translation { slug } } } } } } } }' }) }).then(res => res.json()))
  .data.products.edges.map(e => ({ id: +e.node._id, saleable: e.node.isSaleable === '1' || e.node.isSaleable === true, cats: e.node.categories.edges.map(c => c.node.translation.slug) }));
const inStock = cat => catalog.find(p => p.saleable && p.cats.includes(cat))?.id;
const [SAREE, KURTI, JEWEL] = [inStock('sarees'), inStock('kurtis') ?? inStock('co-ords'), inStock('jewellery')];
const ok = (label, cond, extra = '') => { console.log(`${cond ? '✓' : '✗'} ${label}${extra ? ' — ' + extra : ''}`); if (!cond) process.exitCode = 1; };

for (const p of ['/', '/shop', '/shop/sarees', '/product/kanchipuram-silk-saree-maroon-gold', '/bridal', '/checkout', '/login', '/track', '/does-not-exist']) {
  const r = await call(p);
  const title = typeof r.data === 'string' ? (r.data.match(/<title>([^<]*)<\/title>/) ?? [])[1] : '';
  ok(`GET ${p}`, p === '/does-not-exist' ? r.status === 404 : r.status === 200, `${r.status} · ${title}`);
}
const home = await call('/');
ok('home lists live products', home.data.includes('Kanchipuram Silk Saree'), 'product names in HTML');
const pdp = await call('/product/kanchipuram-silk-saree-maroon-gold');
ok('product page has JSON-LD + INR price', pdp.data.includes('"priceCurrency":"INR"') && pdp.data.includes('8,499'));

let r = await call('/api/bag', { action: 'add', productId: SAREE, quantity: 1 });
ok('add saree to bag', r.data.count === 1, `subtotal ₹${r.data.subtotal}`);
r = await call('/api/bag', { action: 'add', productId: KURTI, quantity: 2 });
ok('add kurti set ×2', r.data.count === 3, `subtotal ₹${r.data.subtotal}`);
const kurti = r.data.lines.find(l => l.productId === KURTI);
r = await call('/api/bag', { action: 'update', itemId: kurti.itemId, quantity: 1 });
ok('update quantity', r.data.count === 2);
r = await call('/api/bag', { action: 'coupon', code: 'aaromaley10' });
ok('apply AAROMALEY10', r.data.coupon === 'AAROMALEY10', `discount ₹${r.data.discount}`);
r = await call('/api/bag', { action: 'coupon', code: 'FAKE50' });
ok('reject invalid coupon', !!r.data.error, r.data.error ?? '');
r = await call('/api/bag');
ok('bag persists via cookie and keeps AAROMALEY10', r.data.count === 2 && r.data.coupon === 'AAROMALEY10', `coupon: ${r.data.coupon}`);

r = await call('/api/checkout', { step: 'address', address: { firstName: 'Priya', lastName: 'Sharma', email: 'priya.smoke@example.com', phone: '98400 12345', address: '12, 3rd Cross Street, Mylapore', city: 'Chennai', state: 'TN', postcode: '600004' } });
ok('save address', !r.data.error, r.data.error ?? `rates: ${r.data.rates?.map(x => x.method + ' ₹' + x.price).join(', ')} · pay: ${r.data.payments?.map(x => x.method).join(', ')}`);
r = await call('/api/checkout', { step: 'options', shipping: 'flatrate_flatrate', payment: 'cashondelivery' });
ok('set delivery + COD', !r.data.error, r.data.error ?? `shipping ₹${r.data.cart?.shipping} · GST ₹${r.data.cart?.tax?.toFixed(2)} · total ₹${r.data.cart?.grandTotal}`);
const expected = r.data.cart?.grandTotal;
ok('total = subtotal − 10% coupon (free shipping)', expected && Math.abs(expected - (r.data.cart.subtotal - r.data.cart.discount)) < 0.01, `₹${expected}`);
r = await call('/api/checkout', { step: 'place' });
const orderId = r.data.orderId;
ok('place order', !!orderId, r.data.error ?? `order #${orderId}`);
r = await call('/api/bag');
ok('bag empty after order', r.data.count === 0);
const s = await call(`/order/${orderId}`);
ok('order confirmation page', s.status === 200);

// accounts: guest bag carries over on sign-up, orders show in the account, sign-out works
await call('/api/bag', { action: 'add', productId: JEWEL, quantity: 1 });
const email = `smoke.${Date.now()}@example.com`;
const phone = '9' + String(Date.now()).slice(-9); // mobile numbers must be unique per customer
r = await call('/api/account', { action: 'register', firstName: 'Smoke', lastName: 'Test', email, phone, password: 'Aaromaley@2026' });
ok('register + sign in', r.data.customer?.email === email, r.data.error ?? '');
r = await call('/api/bag');
ok('guest bag merged into account', r.data.count === 1, `count ${r.data.count}`);
r = await call('/api/checkout', { step: 'address', address: { firstName: 'Smoke', lastName: 'Test', email, phone, address: '4th Floor, Tidel Park', city: 'Chennai', state: 'TN', postcode: '600113' } });
await call('/api/checkout', { step: 'options', shipping: r.data.rates?.[0]?.method, payment: 'cashondelivery' });
r = await call('/api/checkout', { step: 'place' });
ok('customer order placed', !!r.data.orderId, r.data.error ?? `order #${r.data.orderId}`);
r = await call('/api/account');
ok('account lists the order', r.data.orders?.length === 1, r.data.orders?.map(o => `#${o.number} ${o.status} ₹${o.total}`).join(', '));
r = await call('/api/account', { action: 'logout' });
r = await call('/api/account');
ok('signed out', r.data.customer === null);
r = await call('/api/account', { action: 'login', email, password: 'wrong-password' });
ok('wrong password rejected', !!r.data.error, r.data.error ?? '');
