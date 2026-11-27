// End-to-end guest checkout against the Bagisto GraphQL API (run: node scripts/e2e-checkout.mjs).
// Creates a real order in the local store: cart → add items → coupon → address → shipping → COD → order.
import { readFileSync } from 'node:fs';

const env = Object.fromEntries(readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
  .split(/\r?\n/).filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const URL_ = env.BAGISTO_GRAPHQL_URL, KEY = env.BAGISTO_STOREFRONT_KEY;
let token = null;

async function gql(query, variables = {}) {
  const res = await fetch(URL_, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-STOREFRONT-KEY': KEY, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ query, variables }),
  });
  const j = await res.json();
  if (j.errors) throw new Error(JSON.stringify(j.errors, null, 1).slice(0, 800));
  return j.data;
}
const step = (n, v) => console.log(`✓ ${n}`, v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v));

const CART = `id _id itemsQty couponCode formattedSubtotal formattedDiscountAmount formattedTaxTotal formattedShippingAmount formattedGrandTotal grandTotal success message
  items { edges { node { id _id productId name sku quantity formattedPrice formattedTotal } } }`;

const t = await gql(`mutation { createCartToken(input: {}) { cartToken { cartToken success message } } }`);
token = t.createCartToken.cartToken.cartToken; step('cart token', token);

const prods = (await gql(`{ products(first: 3) { edges { node { _id sku name } } } }`)).products.edges.map(e => e.node);
for (const p of prods.slice(0, 2)) {
  const r = await gql(`mutation($pid: Int!) { createAddProductInCart(input: { productId: $pid, quantity: 1 }) { addProductInCart { ${CART} } } }`, { pid: +p._id });
  step(`added ${p.sku}`, r.createAddProductInCart.addProductInCart.formattedGrandTotal);
}

const c = await gql(`mutation { createApplyCoupon(input: { couponCode: "AAROMALEY10" }) { applyCoupon { ${CART} } } }`);
const cart = c.createApplyCoupon.applyCoupon;
step('coupon', `${cart.couponCode} → discount ${cart.formattedDiscountAmount}, tax ${cart.formattedTaxTotal}, total ${cart.formattedGrandTotal}`);

const addr = {
  billingFirstName: 'Priya', billingLastName: 'Sharma', billingEmail: 'priya.test@example.com', billingAddress: '12, 3rd Cross Street, Mylapore',
  billingCountry: 'IN', billingState: 'TN', billingCity: 'Chennai', billingPostcode: '600004', billingPhoneNumber: '9840012345', useForShipping: true,
};
const a = await gql(`mutation($i: createCheckoutAddressInput!) { createCheckoutAddress(input: $i) { checkoutAddress { success message } } }`, { i: addr });
step('address', a.createCheckoutAddress.checkoutAddress);

const rates = (await gql(`{ collectionShippingRates { code label method methodTitle formattedPrice price } }`)).collectionShippingRates;
step('shipping rates', rates.map(r => `${r.method} ${r.formattedPrice}`));

const s = await gql(`mutation($m: String!) { createCheckoutShippingMethod(input: { shippingMethod: $m }) { checkoutShippingMethod { success message } } }`, { m: rates[0].method });
step('shipping method', s.createCheckoutShippingMethod.checkoutShippingMethod);

const pms = (await gql(`{ collectionPaymentMethods { method title isAllowed } }`)).collectionPaymentMethods;
step('payment methods', pms.map(p => p.method));

const pm = await gql(`mutation { createCheckoutPaymentMethod(input: { paymentMethod: "cashondelivery" }) { checkoutPaymentMethod { success message } } }`);
step('payment method', pm.createCheckoutPaymentMethod.checkoutPaymentMethod);

const o = await gql(`mutation { createCheckoutOrder(input: {}) { checkoutOrder { orderId success message redirect redirectUrl } } }`);
step('ORDER PLACED', o.createCheckoutOrder.checkoutOrder);
