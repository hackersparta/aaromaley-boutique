/* eslint-disable @typescript-eslint/no-explicit-any -- GraphQL responses are dynamic JSON; every value is mapped into typed objects (Product, Cart, ...) before leaving this file. */
import 'server-only';
import type { Address, Banner, Cart, CartLine, PaymentMethod, Product, Review, ShippingRate } from './types';
import { EMPTY_CART } from './types';

/**
 * Server-side client for the Bagisto storefront GraphQL API.
 * The storefront key stays on the server; cart and customer tokens travel in httpOnly cookies.
 */
const ENDPOINT = process.env.BAGISTO_GRAPHQL_URL ?? 'http://localhost:8090/api/graphql';
const KEY = process.env.BAGISTO_STOREFRONT_KEY ?? '';

export class BagistoError extends Error {}

type Opts = { token?: string | null; revalidate?: number | false; tags?: string[] };

export async function gql<T = any>(query: string, variables: Record<string, unknown> = {}, opts: Opts = {}): Promise<T> {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-STOREFRONT-KEY': KEY,
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    },
    body: JSON.stringify({ query, variables }),
    ...(opts.revalidate === undefined || opts.token
      ? { cache: 'no-store' as const }
      : { next: { revalidate: opts.revalidate, tags: opts.tags } }),
  });
  const text = await res.text();
  let json: any;
  try { json = JSON.parse(text); } catch { throw new BagistoError(`Store API returned ${res.status}`); }
  if (json.errors?.length) throw new BagistoError(json.errors.map((e: any) => e.debugMessage || e.message).join('; '));
  return json.data as T;
}

/* ---------------------------------- catalog ---------------------------------- */

const CAT_LABEL: Record<string, string> = { sarees: 'Sarees', lehengas: 'Lehengas', kurtis: 'Kurtis', 'co-ords': 'Co-ords', jewellery: 'Jewellery' };

const PRODUCT_FIELDS = `_id sku name urlKey price specialPrice isSaleable new featured shortDescription description
  images(first: 12) { edges { node { publicPath position } } }
  categories(first: 5) { edges { node { translation { slug } } } }
  attributeValues(first: 80) { edges { node { value attribute { code } } } }
  reviews(first: 50) { edges { node { _id name title rating comment status createdAt } } }`;
// Note: `approvedReviews` on a product returns every review in the store (bagisto-api 2.4), so use `reviews`.

const stripHtml = (s: string | null) => (s ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

// Colours for the drawn fallback artwork, by colour family, for products without photos.
const TONE_ART: Record<string, [string, string, string]> = {
  Red: ['#9B3442', '#4E1621', '#D9B36A'], Pink: ['#D88FA0', '#9B3F5A', '#F2DFC0'], Green: ['#2F6B5E', '#163A33', '#D4B46E'],
  Blue: ['#22577A', '#12324A', '#D8B25C'], Purple: ['#8E5F86', '#4A2843', '#E6D3A3'], Yellow: ['#E2B24E', '#A87818', '#6B1F2A'],
  Ivory: ['#F2EADF', '#D6C6AE', '#B89A6A'], Gold: ['#3A2A22', '#1E1512', '#D6AE5E'], Silver: ['#5B5F66', '#2C2F33', '#D9DCE0'],
};

function mapProduct(n: any): Product {
  const slugs: string[] = (n.categories?.edges ?? []).map((e: any) => e.node.translation?.slug).filter(Boolean);
  const catSlug = slugs.find(s => CAT_LABEL[s]) ?? slugs[0] ?? 'sarees';
  const attrs: Record<string, string> = Object.fromEntries((n.attributeValues?.edges ?? []).map((e: any) => [e.node.attribute?.code, e.node.value ?? '']));
  const reviews: Review[] = (n.reviews?.edges ?? []).map((e: any) => e.node).filter((r: any) => r.status === 'approved')
    .map((r: any) => ({ id: +r._id, name: r.name, title: r.title ?? '', rating: +r.rating, comment: r.comment ?? '', date: r.createdAt }))
    .sort((a: Review, b: Review) => b.date.localeCompare(a.date));
  const regular = parseFloat(n.price) || 0;
  const special = n.specialPrice ? parseFloat(n.specialPrice) : 0;
  const images = (n.images?.edges ?? []).map((e: any) => e.node).sort((a: any, b: any) => +a.position - +b.position).map((i: any) => i.publicPath);
  const fab = attrs.fabric ?? '';
  const tone = attrs.colour_family ?? '';
  const bridal = slugs.includes('bridal');
  const [c1, c2, z] = TONE_ART[tone] ?? ['#C9A04A', '#17483B', '#E9C77A'];
  const avg = reviews.length ? reviews.reduce((t, r) => t + r.rating, 0) / reviews.length : 0;
  return {
    id: +n._id,
    sku: n.sku,
    slug: n.urlKey,
    name: n.name,
    cat: CAT_LABEL[catSlug] ?? 'Sarees',
    catSlug,
    fab,
    tone,
    occ: (attrs.occasion ?? '').split(',').map(s => s.trim()).filter(Boolean),
    price: special && special < regular ? special : regular,
    mrp: special && special < regular ? regular : 0,
    images,
    tag: n.new === '1' || n.new === true ? 'New' : n.featured === '1' || n.featured === true ? 'Bestseller' : '',
    r: Math.round(avg * 10) / 10,
    n: reviews.length,
    reviews,
    silk: /silk/i.test(fab),
    bridal,
    inStock: n.isSaleable === '1' || n.isSaleable === true,
    description: n.description ?? '',
    shortDescription: stripHtml(n.shortDescription),
    c1, c2, z,
  };
}

/** Published homepage banners (Admin → Settings → Themes). Empty when none are published. */
export async function getBanners(): Promise<Banner[]> {
  try {
    const res = await fetch(`${new URL(ENDPOINT).origin}/api/aaromaley/banners`, { headers: { Accept: 'application/json' }, next: { revalidate: 60 } });
    return res.ok ? ((await res.json()) as Banner[]) : [];
  } catch {
    return [];
  }
}

export async function getProducts(): Promise<Product[]> {
  const d = await gql(`{ products(first: 100) { edges { node { ${PRODUCT_FIELDS} } } } }`, {}, { revalidate: 60, tags: ['products'] });
  return d.products.edges.map((e: any) => mapProduct(e.node));
}

export async function getProduct(slug: string): Promise<Product | null> {
  const d = await gql(`query($k: String) { product(urlKey: $k) { ${PRODUCT_FIELDS} } }`, { k: slug }, { revalidate: 60, tags: ['products'] });
  return d.product ? mapProduct(d.product) : null;
}

/* ------------------------------------ cart ----------------------------------- */

const CART_FIELDS = `itemsQty couponCode subTotalInclTax discountAmount taxTotal shippingAmountInclTax grandTotal selectedShippingRate paymentMethod success message
  items { edges { node { _id productId productUrlKey name sku quantity priceInclTax totalInclTax baseImage } } }`;

function mapCart(c: any): Cart {
  if (!c) return EMPTY_CART;
  const lines: CartLine[] = (c.items?.edges ?? []).map((e: any) => {
    const n = e.node;
    let image: string | null = null;
    // The full photo, not Bagisto's 'medium' one, which is a square crop that cuts off heads in portrait photos.
    try { const b = JSON.parse(n.baseImage ?? 'null'); image = b?.original_image_url ?? b?.medium_image_url ?? null; } catch { /* no image */ }
    // Bagisto builds this URL from the server-to-server host (e.g. https://web/cache/...); keep only the path so browsers load it from our domain.
    if (image) { try { const u = new URL(image); image = u.pathname + u.search; } catch { /* already a path */ } }
    return { itemId: n._id, productId: n.productId, slug: n.productUrlKey, name: n.name, sku: n.sku, qty: n.quantity, unitPrice: n.priceInclTax, lineTotal: n.totalInclTax, image };
  });
  return {
    count: c.itemsQty ?? lines.reduce((a, l) => a + l.qty, 0),
    lines,
    coupon: c.couponCode || null,
    subtotal: c.subTotalInclTax ?? 0,
    discount: c.discountAmount ?? 0,
    tax: c.taxTotal ?? 0,
    shipping: c.shippingAmountInclTax ?? 0,
    grandTotal: c.grandTotal ?? 0,
    shippingMethod: c.selectedShippingRate || null,
    paymentMethod: c.paymentMethod || null,
  };
}

export async function newCartToken(): Promise<string> {
  const d = await gql(`mutation { createCartToken(input: {}) { cartToken { cartToken } } }`);
  return d.createCartToken.cartToken.cartToken;
}

export async function readCart(token: string): Promise<Cart> {
  const d = await gql(`mutation { createReadCart(input: {}) { readCart { ${CART_FIELDS} } } }`, {}, { token });
  return mapCart(d.createReadCart.readCart);
}

export async function addToCart(token: string, productId: number, quantity: number): Promise<Cart> {
  const d = await gql(`mutation($p: Int!, $q: Int!) { createAddProductInCart(input: { productId: $p, quantity: $q }) { addProductInCart { ${CART_FIELDS} } } }`, { p: productId, q: quantity }, { token });
  return mapCart(d.createAddProductInCart.addProductInCart);
}

export async function updateCartItem(token: string, itemId: number, quantity: number): Promise<Cart> {
  const d = await gql(`mutation($i: Int!, $q: Int!) { createUpdateCartItem(input: { cartItemId: $i, quantity: $q }) { updateCartItem { ${CART_FIELDS} } } }`, { i: itemId, q: quantity }, { token });
  return mapCart(d.createUpdateCartItem.updateCartItem);
}

export async function removeCartItem(token: string, itemId: number): Promise<Cart> {
  try {
    await gql(`mutation($i: Int!) { createRemoveCartItem(input: { cartItemId: $i }) { removeCartItem { success } } }`, { i: itemId }, { token });
  } catch (e) {
    // bagisto-api deletes the item, then fails reloading it for the reply ("No query results for model
    // [...CartItem] N"). If the item is really gone, that's a success.
    if (!(e instanceof BagistoError && /No query results/i.test(e.message))) throw e;
    const cart = await readCartOrEmpty(token);
    if (cart.lines.some(l => l.itemId === itemId)) throw e;
    return cart;
  }
  return readCartOrEmpty(token);
}

/** Removing the last item closes the Bagisto cart, after which reading it fails: that's an empty bag. */
async function readCartOrEmpty(token: string): Promise<Cart> {
  try { return await readCart(token); } catch { return EMPTY_CART; }
}

/**
 * Whether the bag's coupon is still allowed for this shopper. Bagisto limits "uses per customer" only
 * for signed-in customers; Aaromaley's check also matches guests by email or mobile number.
 */
export async function couponCheck(token: string): Promise<{ ok: boolean; message?: string }> {
  try {
    const res = await fetch(`${new URL(ENDPOINT).origin}/api/aaromaley/coupon-check`, {
      method: 'POST', headers: { Accept: 'application/json', Authorization: `Bearer ${token}` }, cache: 'no-store',
    });
    const j = await res.json();
    return { ok: j.ok !== false, message: j.message };
  } catch {
    return { ok: true }; // never block checkout because the check itself failed
  }
}

export async function applyCoupon(token: string, code: string): Promise<Cart> {
  const d = await gql(`mutation($c: String!) { createApplyCoupon(input: { couponCode: $c }) { applyCoupon { ${CART_FIELDS} } } }`, { c: code }, { token });
  const cart = d.createApplyCoupon.applyCoupon;
  if (!cart.couponCode) throw new BagistoError(cart.message || 'That coupon can’t be applied to this bag.');
  return mapCart(cart);
}

export async function removeCoupon(token: string): Promise<Cart> {
  await gql(`mutation { createRemoveCoupon(input: {}) { removeCoupon { success } } }`, {}, { token });
  return readCart(token);
}

/* --------------------------------- customers --------------------------------- */

export type Customer = { id: number; firstName: string; lastName: string; email: string; phone: string };
export type OrderSummary = { id: number; number: string; status: string; total: number; items: number; placedAt: string };

export async function registerCustomer(i: { firstName: string; lastName: string; email: string; phone: string; password: string }): Promise<void> {
  await gql(`mutation($i: createCustomerInput!) { createCustomer(input: $i) { customer { _id } } }`, { i: { ...i, confirmPassword: i.password } });
}

export async function loginCustomer(email: string, password: string): Promise<string> {
  const d = await gql(`mutation($e: String!, $p: String!) { createCustomerLogin(input: { email: $e, password: $p }) { customerLogin { token success message } } }`, { e: email, p: password });
  const r = d.createCustomerLogin.customerLogin;
  if (!r.success || !r.token) throw new BagistoError(r.message || 'That email and password don’t match.');
  return r.token;
}

export async function logoutCustomer(token: string): Promise<void> {
  try { await gql(`mutation { createLogout(input: {}) { logout { success } } }`, {}, { token }); } catch { /* token already invalid */ }
}

export async function customerProfile(token: string): Promise<Customer> {
  const d = await gql(`{ readCustomerProfile { _id firstName lastName email phone } }`, {}, { token });
  const c = d.readCustomerProfile;
  return { id: +c._id, firstName: c.firstName, lastName: c.lastName, email: c.email, phone: c.phone ?? '' };
}

export type Delivery = { known: boolean; serviceable: boolean; cod: boolean; days_min: number | null; days_max: number | null };

/** Real delivery answer from the courier (Aaromaley endpoint, cached there). null = couldn't ask; never block on that. */
export async function deliveryInfo(pincode: string): Promise<Delivery | null> {
  try {
    const res = await fetch(`${new URL(ENDPOINT).origin}/api/aaromaley/delivery?pincode=${encodeURIComponent(pincode)}`, {
      headers: { Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(8000),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

export type CourierEvent = { code: string; label: string; text: string; place: string; at: string };
export type Tracking = { courier: string; awb: string; url: string; code: string; label: string; text: string | null; at: string; events: CourierEvent[] };

/** Courier status for the signed-in customer's shipped orders, keyed by order number (Aaromaley endpoint). */
export async function courierTracking(token: string): Promise<Record<string, Tracking>> {
  try {
    const res = await fetch(`${new URL(ENDPOINT).origin}/api/aaromaley/tracking`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` }, cache: 'no-store',
    });
    return res.ok ? await res.json() : {};
  } catch {
    return {}; // tracking is extra; never break the account page over it
  }
}

export async function customerOrders(token: string): Promise<OrderSummary[]> {
  const d = await gql(`{ customerOrders(first: 20) { edges { node { _id incrementId status grandTotal totalQtyOrdered createdAt } } } }`, {}, { token });
  return d.customerOrders.edges.map((e: any) => ({ id: e.node._id, number: e.node.incrementId, status: e.node.status, total: e.node.grandTotal, items: e.node.totalQtyOrdered, placedAt: e.node.createdAt }));
}

/* ---------------------------------- checkout --------------------------------- */

export async function saveAddress(token: string, a: Address): Promise<void> {
  const d = await gql(`mutation($i: createCheckoutAddressInput!) { createCheckoutAddress(input: $i) { checkoutAddress { success message } } }`, {
    i: {
      billingFirstName: a.firstName, billingLastName: a.lastName, billingEmail: a.email, billingPhoneNumber: a.phone,
      billingAddress: a.address, billingCity: a.city, billingState: a.state, billingPostcode: a.postcode, billingCountry: 'IN',
      useForShipping: true,
    },
  }, { token });
  const r = d.createCheckoutAddress.checkoutAddress;
  if (!r.success) throw new BagistoError(r.message || 'We couldn’t save that address.');
}

export async function shippingRates(token: string): Promise<ShippingRate[]> {
  const d = await gql(`{ collectionShippingRates { method methodTitle methodDescription price } }`, {}, { token });
  return (d.collectionShippingRates ?? []).map((r: any) => ({ method: r.method, title: r.methodTitle, price: r.price, description: r.methodDescription ?? '' }));
}

export async function setShipping(token: string, method: string): Promise<void> {
  const d = await gql(`mutation($m: String!) { createCheckoutShippingMethod(input: { shippingMethod: $m }) { checkoutShippingMethod { success message } } }`, { m: method }, { token });
  if (!d.createCheckoutShippingMethod.checkoutShippingMethod.success) throw new BagistoError('We couldn’t set that delivery option.');
}

export async function paymentMethods(token: string): Promise<PaymentMethod[]> {
  const d = await gql(`{ collectionPaymentMethods { method title description } }`, {}, { token });
  return (d.collectionPaymentMethods ?? []).map((m: any) => ({ method: m.method, title: m.title, description: m.description ?? '' }));
}

export async function setPayment(token: string, method: string): Promise<void> {
  const d = await gql(`mutation($m: String!) { createCheckoutPaymentMethod(input: { paymentMethod: $m }) { checkoutPaymentMethod { success message } } }`, { m: method }, { token });
  if (!d.createCheckoutPaymentMethod.checkoutPaymentMethod.success) throw new BagistoError('We couldn’t set that payment method.');
}

/**
 * One-time code that lets the shopper's browser open Razorpay for this cart (see Aaromaley's
 * RazorpayBridgeController). Called server to server, so the cart token never goes into a URL.
 */
export async function razorpayHandoff(token: string): Promise<string> {
  const res = await fetch(`${new URL(ENDPOINT).origin}/razorpay/handoff`, {
    method: 'POST', headers: { Accept: 'application/json', Authorization: `Bearer ${token}` }, cache: 'no-store',
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.code) throw new BagistoError(j.error || 'Online payment is unavailable right now. Please try again or choose cash on delivery.');
  return j.code;
}

export async function placeOrder(token: string): Promise<{ orderId: string; redirectUrl: string | null }> {
  const d = await gql(`mutation { createCheckoutOrder(input: {}) { checkoutOrder { orderId success message redirect redirectUrl } } }`, {}, { token });
  const o = d.createCheckoutOrder.checkoutOrder;
  if (!o.success) throw new BagistoError(o.message || 'We couldn’t place your order.');
  return { orderId: o.orderId, redirectUrl: o.redirect ? o.redirectUrl : null };
}
