import { NextResponse } from 'next/server';
import { addToCart, BagistoError, courierTracking, customerOrders, customerProfile, loginCustomer, logoutCustomer, readCart, registerCustomer } from '@/lib/bagisto';
import { CART_COOKIE, CUSTOMER_COOKIE, cookieOpts, sessionTokens } from '@/lib/session';

/** GET /api/account → { customer, orders } or { customer: null } */
export async function GET() {
  const { customer } = await sessionTokens();
  if (!customer) return NextResponse.json({ customer: null, orders: [] });
  try {
    const [profile, orders, tracking] = await Promise.all([customerProfile(customer), customerOrders(customer), courierTracking(customer)]);
    return NextResponse.json({ customer: profile, orders: orders.map(o => ({ ...o, tracking: tracking[o.number] ?? null })) });
  } catch {
    const res = NextResponse.json({ customer: null, orders: [] });
    res.cookies.delete(CUSTOMER_COOKIE); // expired session
    return res;
  }
}

/**
 * POST /api/account
 *   { action: 'register', firstName, lastName, email, phone, password }
 *   { action: 'login', email, password }
 *   { action: 'logout' }
 */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const { customer, guest } = await sessionTokens();

  try {
    if (b.action === 'logout') {
      if (customer) await logoutCustomer(customer);
      const res = NextResponse.json({ ok: true });
      res.cookies.delete(CUSTOMER_COOKIE);
      return res;
    }

    if (b.action === 'register' || b.action === 'login') {
      const email = String(b.email ?? '').trim().toLowerCase();
      const password = String(b.password ?? '');
      if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
      if (password.length < 8) return NextResponse.json({ error: 'Passwords need at least 8 characters.' }, { status: 400 });

      if (b.action === 'register') {
        const phone = String(b.phone ?? '').replace(/\D/g, '').slice(-10);
        if (!String(b.firstName ?? '').trim() || !String(b.lastName ?? '').trim()) return NextResponse.json({ error: 'Enter your first and last name.' }, { status: 400 });
        if (!/^[6-9]\d{9}$/.test(phone)) return NextResponse.json({ error: 'Enter a valid 10-digit mobile number.' }, { status: 400 });
        await registerCustomer({ firstName: String(b.firstName).trim(), lastName: String(b.lastName).trim(), email, phone, password });
      }

      const token = await loginCustomer(email, password);

      // carry the guest bag into the customer's account
      if (guest) {
        try {
          const g = await readCart(guest);
          for (const l of g.lines) await addToCart(token, l.productId, l.qty);
        } catch { /* empty or expired guest bag */ }
      }

      const res = NextResponse.json({ customer: await customerProfile(token) });
      res.cookies.set(CUSTOMER_COOKIE, token, cookieOpts);
      res.cookies.delete(CART_COOKIE);
      return res;
    }

    return NextResponse.json({ error: 'Unknown account action.' }, { status: 400 });
  } catch (e) {
    let msg = e instanceof BagistoError ? e.message : 'The store is unavailable right now. Please try again.';
    if (/already been taken|unique|duplicate/i.test(msg)) {
      msg = /phone/i.test(msg)
        ? 'An account with this mobile number already exists. Sign in instead.'
        : 'An account with this email already exists. Sign in instead.';
    }
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
