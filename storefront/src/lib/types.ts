// Shared storefront types (safe for client and server).

export type Product = {
  id: number;           // Bagisto product id
  sku: string;
  slug: string;         // url key
  name: string;
  cat: string;          // display category: Sarees | Lehengas | Kurtis | Co-ords | Jewellery
  catSlug: string;
  fab: string;
  tone: string;
  occ: string[];
  price: number;        // selling price, incl. GST
  mrp: number;          // 0 when not discounted
  images: string[];
  tag: string;
  r: number;           // average rating (0 when no reviews)
  n: number;           // review count
  reviews: Review[];
  silk?: boolean;
  bridal?: boolean;
  inStock: boolean;
  description: string;
  shortDescription: string;
  // colours for the drawn fallback artwork when a product has no photo yet
  c1: string; c2: string; z: string;
};

/** Homepage banner: the phone image (4:5) is optional; link is a path inside the site. */
export type Banner = { desktop: string; mobile: string | null; link: string; title: string };

export type Review = { id: number; name: string; title: string; rating: number; comment: string; date: string };

export type CartLine = {
  itemId: number;
  productId: number;
  slug: string;
  name: string;
  sku: string;
  qty: number;
  unitPrice: number;    // incl. GST
  lineTotal: number;    // incl. GST
  image: string | null;
};

export type Cart = {
  count: number;
  lines: CartLine[];
  coupon: string | null;
  subtotal: number;     // incl. GST
  discount: number;
  tax: number;
  shipping: number;
  grandTotal: number;
  shippingMethod: string | null;
  paymentMethod: string | null;
};

export const EMPTY_CART: Cart = { count: 0, lines: [], coupon: null, subtotal: 0, discount: 0, tax: 0, shipping: 0, grandTotal: 0, shippingMethod: null, paymentMethod: null };

export type Address = {
  firstName: string; lastName: string; email: string; phone: string;
  address: string; city: string; state: string; postcode: string;
};

export type ShippingRate = { method: string; title: string; price: number; description: string };
export type PaymentMethod = { method: string; title: string; description: string };
