import { NextResponse } from 'next/server';
import { addToCart, applyCoupon, BagistoError, newCartToken, readCart, removeCartItem, removeCoupon, updateCartItem } from '@/lib/bagisto';
import { CART_COOKIE, cookieOpts, sessionTokens } from '@/lib/session';
import { EMPTY_CART } from '@/lib/types';

/** GET /api/bag → current bag (customer's if signed in, else the guest bag) */
export async function GET() {
  const { cart: token, customer } = await sessionTokens();
  if (!token) return NextResponse.json(EMPTY_CART);
  try {
    return NextResponse.json(await readCart(token));
  } catch {
    // no cart yet for this customer, or a stale/completed guest token
    const res = NextResponse.json(EMPTY_CART);
    if (!customer) res.cookies.delete(CART_COOKIE);
    return res;
  }
}

/** POST /api/bag { action: add | update | remove | coupon | uncoupon, ... } */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  let { cart: token } = await sessionTokens();
  const { customer } = await sessionTokens();
  let fresh = false;

  try {
    if (!token) {
      if (body.action !== 'add') return NextResponse.json(EMPTY_CART);
      token = await newCartToken();
      fresh = true;
    }
    let cart;
    switch (body.action) {
      case 'add': cart = await addToCart(token, Number(body.productId), Math.max(1, Number(body.quantity) || 1)); break;
      case 'update': cart = await updateCartItem(token, Number(body.itemId), Math.max(1, Number(body.quantity) || 1)); break;
      case 'remove': cart = await removeCartItem(token, Number(body.itemId)); break;
      case 'coupon': {
        // Bagisto drops the current coupon when a new one fails, so restore it on failure.
        const previous = fresh ? null : (await readCart(token)).coupon;
        try {
          cart = await applyCoupon(token, String(body.code ?? '').trim().toUpperCase());
        } catch (e) {
          if (previous) await applyCoupon(token, previous).catch(() => null);
          throw new BagistoError(`That code isn’t valid for this bag.${previous ? ` ${previous} is still applied.` : ''}`);
        }
        break;
      }
      case 'uncoupon': cart = await removeCoupon(token); break;
      default: return NextResponse.json({ error: 'Unknown bag action.' }, { status: 400 });
    }
    const res = NextResponse.json(cart);
    if (fresh) res.cookies.set(CART_COOKIE, token, cookieOpts);
    // Bagisto closes a guest cart once its last item is removed and won't reopen it for the same token,
    // so start a fresh bag next time instead of adding to one we can no longer read.
    if (body.action === 'remove' && !customer && !cart.lines.length) res.cookies.delete(CART_COOKIE);
    return res;
  } catch (e) {
    const msg = e instanceof BagistoError ? e.message : 'The store is unavailable right now. Please try again.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
