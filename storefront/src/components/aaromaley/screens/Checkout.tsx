'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { COD_FEE, fmt, INDIA_STATES, multiBuyTier, ONLINE_DISCOUNT } from '@/lib/format';
import { useStore } from '@/lib/store';
import { lineItem, rememberOrder, track } from '@/lib/track';
import type { Address, Cart, PaymentMethod, ShippingRate } from '@/lib/types';
import { Go, Icon, ProductImage } from '../brand';

const EMPTY: Address = { firstName: '', lastName: '', email: '', phone: '', address: '', city: '', state: 'TN', postcode: '' };
const PAY_ICON: Record<string, string> = { cashondelivery: 'cash', razorpay: 'phone', phonepe: 'phone', payu: 'card', payglocal: 'card' };

async function post(body: Record<string, unknown>) {
  const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j;
}

export default function Checkout() {
  const { cart, setCart, cartReady, byId, bag, busy: bagBusy, setPlaced, go } = useStore();
  const [addr, setAddr] = useState<Address>(EMPTY);
  const [step, setStep] = useState<1 | 2>(1);
  const [rates, setRates] = useState<ShippingRate[]>([]);
  const [payments, setPayments] = useState<PaymentMethod[]>([]);
  const [ship, setShip] = useState('');
  const [pay, setPay] = useState('');
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  // Marketing consent: unticked by default, only saved when the customer ticks it (DPDP / WhatsApp opt-in).
  const [offers, setOffers] = useState(false);
  const offersSaved = useRef(false);

  // remember the address on this device for repeat orders
  useEffect(() => { try { const s = localStorage.getItem('aar_addr'); if (s) setAddr({ ...EMPTY, ...JSON.parse(s) }); } catch { /* ignore */ } }, []);

  const begun = useRef(false);
  useEffect(() => {
    if (!cartReady || !cart.lines.length || begun.current) return;
    begun.current = true;
    track('begin_checkout', { value: cart.subtotal - cart.discount, ...(cart.coupon ? { coupon: cart.coupon } : {}), items: cart.lines.map(lineItem) });
  }, [cartReady, cart]);

  // back from Razorpay without paying: say why (the bag is still here)
  useEffect(() => {
    const r = new URLSearchParams(window.location.search).get('payment');
    const msg = ({ cancelled: 'Payment cancelled. Your bag is saved, so you can try again.', failed: 'The payment didn’t go through. No money was taken; please try again or choose cash on delivery.', expired: 'That payment link expired. Please place the order again.' } as Record<string, string>)[r ?? ''];
    if (msg) { toast(msg); window.history.replaceState(null, '', window.location.pathname); }
  }, []);
  const set = (k: keyof Address) => (e: React.ChangeEvent<HTMLInputElement>) => setAddr(a => ({ ...a, [k]: e.target.value }));

  if (!cartReady) return (
    <section className="screen" data-screen="checkout" data-clarity-mask="true"><div className="wrap nf"><p className="muted">Loading your bag…</p></div></section>
  );

  if (!cart.lines.length) return (
    <section className="screen" data-screen="checkout" data-clarity-mask="true"><div className="wrap nf">
      <h1 className="h2">Your bag is empty</h1><p className="muted">Add something you love, then come back to check out.</p>
      <Go to="shop" cat="All" className="btn btn-wine">Explore the collection</Go>
    </div></section>
  );

  async function saveAddress(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const j = await post({ step: 'address', address: addr });
      try { localStorage.setItem('aar_addr', JSON.stringify(addr)); } catch { /* ignore */ }
      if (offers && !offersSaved.current) {
        offersSaved.current = true;
        for (const contact of [addr.phone, addr.email]) {
          fetch('/api/aaromaley/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ contact, source: 'checkout' }) }).catch(() => { /* never block checkout */ });
        }
      }
      setRates(j.rates); setPayments(j.payments); setCart(j.cart as Cart);
      if (j.notice) toast(j.notice);
      const s = j.rates[0]?.method ?? '', p = j.payments[0]?.method ?? '';
      setShip(s); setPay(p);
      if (s || p) { const o = await post({ step: 'options', shipping: s, payment: p }); setCart(o.cart); }
      setStep(2);
    } catch (err) { toast((err as Error).message); } finally { setBusy(false); }
  }

  async function choose(next: { shipping?: string; payment?: string }) {
    if (next.shipping) setShip(next.shipping);
    if (next.payment) setPay(next.payment);
    setBusy(true);
    try { const o = await post({ step: 'options', ...next }); setCart(o.cart); } catch (err) { toast((err as Error).message); } finally { setBusy(false); }
  }

  async function place() {
    setBusy(true);
    try {
      rememberOrder({ value: cart.grandTotal, tax: cart.tax, shipping: cart.shipping, coupon: cart.coupon, items: cart.lines.map(lineItem) });
      const o = await post({ step: 'place' });
      if (o.redirectUrl) { window.location.href = o.redirectUrl; return; }
      const payTitle = payments.find(m => m.method === pay)?.title ?? pay;
      setPlaced({ orderId: o.orderId, total: cart.grandTotal, pay: payTitle, items: cart.lines.map(l => ({ name: l.name, qty: l.qty, lineTotal: l.lineTotal, image: l.image })) });
      setCart({ ...cart, lines: [], count: 0 });
      go('success', { id: o.orderId });
    } catch (err) { toast((err as Error).message); setBusy(false); }
  }

  const applyCoupon = async (e: FormEvent) => { e.preventDefault(); const c = await bag({ action: 'coupon', code: code.trim() || 'AAROMALEY10' }); if (c) { toast(`${c.coupon} applied`); setCode(''); } };
  const shipping = step === 2 ? cart.shipping : null;
  // The server adds the COD fee to the delivery charge and the online discount to the discount; show them apart.
  const method = cart.paymentMethod || pay;
  const codFee = step === 2 && method === 'cashondelivery' && (cart.shipping ?? 0) >= COD_FEE ? COD_FEE : 0;
  const shipOnly = shipping === null ? null : Math.max(0, shipping - codFee);
  const onlineOff = step === 2 && method === 'razorpay' && cart.discount >= ONLINE_DISCOUNT ? ONLINE_DISCOUNT : 0;
  const couponOff = Math.max(0, Math.round((cart.discount - onlineOff) * 100) / 100);

  return (
    <section className="screen" data-screen="checkout" data-clarity-mask="true"><div className="wrap">
      <div className="ck-steps"><span className="d">✓ Bag</span><hr /><span className={step === 1 ? 'c' : 'd'}>{step === 2 ? '✓ ' : ''}Address</span><hr /><span className={step === 2 ? 'c' : ''}>Delivery & payment</span></div>
      <div className="ck-grid">
        <div className="ck-main">
          <form className="ck-sec" onSubmit={saveAddress}>
            <h2><span className="n">1</span>Contact and delivery address</h2>
            {step === 2 ? (
              <div className="row between" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div><b>{addr.firstName} {addr.lastName}</b> · +91 {addr.phone}<p className="muted sm">{addr.address}, {addr.city}, {INDIA_STATES[addr.state]} – {addr.postcode}<br />{addr.email}</p></div>
                <button type="button" className="link" onClick={() => setStep(1)}>Change</button>
              </div>
            ) : (<>
              <div className="two">
                <div className="field"><Label htmlFor="fn">First name</Label><Input id="fn" autoComplete="given-name" required value={addr.firstName} onChange={set('firstName')} /></div>
                <div className="field"><Label htmlFor="ln">Last name</Label><Input id="ln" autoComplete="family-name" required value={addr.lastName} onChange={set('lastName')} /></div>
              </div>
              <div className="two">
                <div className="field"><Label htmlFor="ph">Mobile number</Label><Input id="ph" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="10-digit mobile" required value={addr.phone} onChange={set('phone')} /></div>
                <div className="field"><Label htmlFor="em">Email (for your invoice)</Label><Input id="em" type="email" autoComplete="email" required value={addr.email} onChange={set('email')} /></div>
              </div>
              <label className="ck-optin"><input type="checkbox" checked={offers} onChange={e => setOffers(e.target.checked)} /><span>Send me new arrivals and offers on WhatsApp and email. <span className="muted">You can stop anytime.</span></span></label>
              <div className="field"><Label htmlFor="ad">House, street and area</Label><Input id="ad" autoComplete="street-address" required value={addr.address} onChange={set('address')} /></div>
              <div className="two">
                <div className="field"><Label htmlFor="ci">City</Label><Input id="ci" autoComplete="address-level2" required value={addr.city} onChange={set('city')} /></div>
                <div className="field"><Label htmlFor="pc">Pincode</Label><Input id="pc" inputMode="numeric" maxLength={6} autoComplete="postal-code" required value={addr.postcode} onChange={e => setAddr(a => ({ ...a, postcode: e.target.value.replace(/\D/g, '') }))} /></div>
              </div>
              <div className="field"><Label htmlFor="st">State</Label>
                <Select value={addr.state} onValueChange={v => setAddr(a => ({ ...a, state: v }))}>
                  <SelectTrigger id="st" className="bg-white"><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.entries(INDIA_STATES).map(([c, n]) => <SelectItem key={c} value={c}>{n}</SelectItem>)}</SelectContent>
                </Select></div>
              <button className="btn btn-wine" disabled={busy} style={{ justifySelf: 'start' }}>{busy ? 'Saving…' : 'Continue to delivery'}</button>
            </>)}
          </form>

          <section className="ck-sec" style={step === 1 ? { opacity: 0.55 } : undefined}>
            <h2><span className="n">2</span>Delivery</h2>
            {step === 1 ? <p className="muted sm">Add your address to see delivery options.</p> : (
              <RadioGroup value={ship} onValueChange={v => choose({ shipping: v })} className="gap-3">
                {rates.map(r => (
                  <label key={r.method} className="oc" htmlFor={'s-' + r.method}><RadioGroupItem value={r.method} id={'s-' + r.method} />
                    <span className="grow"><b>{r.title} · {cart.shipping === 0 && ship === r.method ? 'FREE' : fmt(r.price)}</b><p>{r.description}</p></span></label>
                ))}
              </RadioGroup>
            )}
          </section>

          <section className="ck-sec" style={step === 1 ? { opacity: 0.55 } : undefined}>
            <h2><span className="n">3</span>Payment</h2>
            {step === 1 ? <p className="muted sm">Choose how to pay after adding your address.</p> : (<>
              <RadioGroup value={pay} onValueChange={v => choose({ payment: v })} className="gap-3">
                {payments.map(m => (
                  <label key={m.method} className="oc" htmlFor={'p-' + m.method}><RadioGroupItem value={m.method} id={'p-' + m.method} />
                    <span style={{ color: pay === m.method ? 'var(--brand)' : 'var(--muted)' }}><Icon n={PAY_ICON[m.method] ?? 'wallet'} s={22} /></span>
                    <span className="grow"><b>{m.title}</b><p>{m.description}</p>{m.method === 'razorpay' && <p className="ok-t sm">Save {fmt(ONLINE_DISCOUNT)} when you pay online</p>}{m.method === 'cashondelivery' && <p className="sm" style={{ color: 'var(--wine)', fontWeight: 600 }}>+ {fmt(COD_FEE)} cash-on-delivery fee</p>}</span></label>
                ))}
              </RadioGroup>
              {!payments.some(m => m.method !== 'cashondelivery') && <p className="muted sm">UPI, cards and net banking open once Razorpay is connected.</p>}
              {payments.length > 0 && !payments.some(m => m.method === 'cashondelivery') && <p className="muted sm">Cash on delivery is available on orders up to ₹10,000.</p>}
            </>)}
          </section>
        </div>

        <aside className="ck-sum"><h2 className="h3">Order summary</h2>
          {cart.lines.map(l => { const p = byId(l.productId); return (
            <div className="mini" key={l.itemId}><span className="th">{p ? <ProductImage p={p} /> : null}</span><span><b>{l.name}</b><span className="muted">Qty {l.qty}</span></span><span style={{ fontWeight: 600 }}>{fmt(l.lineTotal)}</span></div>
          ); })}
          {cart.coupon ? <div className="row between sm coupon-ok"><span className="row"><Icon n="tag" s={16} /><b>{cart.coupon}</b> applied</span><button className="link sm" disabled={bagBusy} onClick={() => bag({ action: 'uncoupon' })}>Remove</button></div>
            : <form className="coupon" onSubmit={applyCoupon}><label htmlFor="cpn2" className="sr-only">Coupon code</label><Input id="cpn2" value={code} onChange={e => setCode(e.target.value)} placeholder="Coupon code" /><button className="btn btn-line btn-sm" style={{ height: 40 }} disabled={bagBusy}>Apply</button></form>}
          <div style={{ display: 'grid', gap: 10 }}>
            <div className="sumr"><span className="muted">Subtotal</span><span>{fmt(cart.subtotal)}</span></div>
            {couponOff > 0 && <div className="sumr g"><span className="muted">{cart.coupon ? `Coupon (${cart.coupon})` : `Multi-buy discount (${multiBuyTier(cart.lines.reduce((n, l) => n + l.qty, 0))?.pct ?? 0}%)`}</span><span>− {fmt(couponOff)}</span></div>}
            {onlineOff > 0 && <div className="sumr g"><span className="muted">Online payment discount</span><span>− {fmt(onlineOff)}</span></div>}
            <div className={`sumr ${shipOnly === 0 ? 'g' : ''}`}><span className="muted">Shipping</span><span>{shipOnly === null ? 'Next step' : shipOnly ? fmt(shipOnly) : 'FREE'}</span></div>
            {codFee > 0 && <div className="sumr"><span className="muted">Cash on delivery fee</span><span>{fmt(codFee)}</span></div>}
            <div className="sumr total"><span>To pay</span><span>{fmt(step === 2 ? cart.grandTotal : cart.subtotal - cart.discount)}</span></div>
            <p className="muted sm">Prices include GST ({fmt(cart.tax)}). GST invoice sent with your order.</p>
          </div>
          <button className="btn btn-wine btn-block" disabled={step === 1 || busy || !pay || !ship} onClick={place}>
            {busy && step === 2 ? 'Placing order…' : pay === 'cashondelivery' ? `Place order · Pay ${fmt(cart.grandTotal)} on delivery` : <><Icon n="lock" s={16} /> Pay {fmt(cart.grandTotal)}</>}
          </button>
          <p className="secure"><Icon n="shield" s={14} /> Your details are only used to deliver this order</p>
        </aside>
      </div>
    </div></section>
  );
}
