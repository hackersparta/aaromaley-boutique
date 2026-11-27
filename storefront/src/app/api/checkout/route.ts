import { NextResponse } from 'next/server';
import { BagistoError, couponCheck, deliveryInfo, paymentMethods, placeOrder, razorpayHandoff, readCart, removeCoupon, saveAddress, setPayment, setShipping, shippingRates } from '@/lib/bagisto';
import { CART_COOKIE, sessionTokens } from '@/lib/session';
import type { Address } from '@/lib/types';

const ORDER_COOKIE = 'aar_last_order';

const required: (keyof Address)[] = ['firstName', 'lastName', 'email', 'phone', 'address', 'city', 'state', 'postcode'];

/**
 * POST /api/checkout
 *   { step: 'address', address }            → { rates, payments, cart }
 *   { step: 'options', shipping, payment }  → { cart }
 *   { step: 'place' }                       → { orderId, redirectUrl }
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { cart: token, customer } = await sessionTokens();
  if (!token) return NextResponse.json({ error: 'Your bag is empty.' }, { status: 400 });

  try {
    if (body.step === 'address') {
      const a = body.address as Address;
      const missing = required.filter(k => !String(a?.[k] ?? '').trim());
      if (missing.length) return NextResponse.json({ error: `Please fill in: ${missing.join(', ')}.` }, { status: 400 });
      if (!/^[1-9]\d{5}$/.test(a.postcode)) return NextResponse.json({ error: 'Enter a valid 6-digit pincode.' }, { status: 400 });
      if (!/^[6-9]\d{9}$/.test(a.phone.replace(/\D/g, '').slice(-10))) return NextResponse.json({ error: 'Enter a valid 10-digit mobile number.' }, { status: 400 });
      // Ask the courier (Shiprocket) first. If it can't be asked, we never block the order.
      const dl = await deliveryInfo(a.postcode);
      if (dl?.known && !dl.serviceable) {
        return NextResponse.json({ error: `Sorry, our courier doesn’t deliver to pincode ${a.postcode} yet. Message us on WhatsApp and we’ll see what we can do.` }, { status: 400 });
      }
      await saveAddress(token, { ...a, phone: a.phone.replace(/\D/g, '').slice(-10) });
      const [rates, allPayments, cart] = await Promise.all([shippingRates(token), paymentMethods(token), readCart(token)]);
      // No cash on delivery where the courier can't collect cash.
      const codOff = !!dl?.known && !dl.cod && allPayments.some(m => m.method === 'cashondelivery');
      const payments = codOff ? allPayments.filter(m => m.method !== 'cashondelivery') : allPayments;
      const notes = codOff ? ['Cash on delivery isn’t available at your pincode, so please pay online.'] : [];
      // A first-order coupon already used with this email/mobile comes off now, with a note.
      const cc = cart.coupon ? await couponCheck(token) : { ok: true };
      if (!cc.ok) return NextResponse.json({ rates, payments, cart: await removeCoupon(token), notice: [...notes, cc.message].join(' ') });
      return NextResponse.json({ rates, payments, cart, ...(notes.length ? { notice: notes.join(' ') } : {}) });
    }

    if (body.step === 'options') {
      if (body.shipping) await setShipping(token, String(body.shipping));
      if (body.payment) await setPayment(token, String(body.payment));
      return NextResponse.json({ cart: await readCart(token) });
    }

    if (body.step === 'place') {
      const cc = await couponCheck(token);
      if (!cc.ok) { await removeCoupon(token); throw new BagistoError(cc.message ?? 'That coupon can’t be used again.'); }
      const order = await placeOrder(token);
      if (order.redirectUrl) {
        // Online payment: keep the bag until it's paid; send the browser to Razorpay via a one-time code.
        if (!order.redirectUrl.includes('/razorpay/')) throw new BagistoError('This payment method isn’t available right now.');
        const code = await razorpayHandoff(token);
        const site = (process.env.BAGISTO_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/$/, '');
        return NextResponse.json({ orderId: null, redirectUrl: `${site}/razorpay/start?code=${encodeURIComponent(code)}` });
      }
      const res = NextResponse.json(order);
      if (!customer) res.cookies.delete(CART_COOKIE); // the guest cart becomes the order
      res.cookies.set(ORDER_COOKIE, order.orderId, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 });
      return res;
    }

    return NextResponse.json({ error: 'Unknown checkout step.' }, { status: 400 });
  } catch (e) {
    const msg = e instanceof BagistoError ? e.message : 'The store is unavailable right now. Please try again.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
