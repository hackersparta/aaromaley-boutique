import { NextResponse } from 'next/server';
import { CART_COOKIE } from '@/lib/session';

/**
 * GET /api/checkout/done?order=… — where Bagisto sends the shopper after a successful online payment.
 * The paid cart is closed on the Bagisto side, so drop the guest bag cookie, remember the order, and
 * show the order-placed page.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const id = (url.searchParams.get('order') ?? '').replace(/[^\w-]/g, '').slice(0, 40);
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? url.origin;
  const res = NextResponse.redirect(new URL(id ? `/order/${id}` : '/track', base), 303);
  res.cookies.delete(CART_COOKIE);
  if (id) res.cookies.set('aar_last_order', id, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 });
  return res;
}
