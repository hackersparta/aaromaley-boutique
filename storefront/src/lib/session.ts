import 'server-only';
import { cookies } from 'next/headers';

export const CART_COOKIE = 'aar_cart';
export const CUSTOMER_COOKIE = 'aar_customer';
export const cookieOpts = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 30 };

/** Token for cart + checkout calls: the signed-in customer's token, else the guest cart token. */
export async function sessionTokens() {
  const jar = await cookies();
  const customer = jar.get(CUSTOMER_COOKIE)?.value ?? null;
  const guest = jar.get(CART_COOKIE)?.value ?? null;
  return { customer, guest, cart: customer ?? guest };
}
