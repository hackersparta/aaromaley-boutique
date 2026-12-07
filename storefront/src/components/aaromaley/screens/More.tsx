'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { fmt } from '@/lib/format';
import { useStore } from '@/lib/store';
import { reportPurchase } from '@/lib/track';
import { AMark, Go, Icon, ProductCard, ProductImage } from '../brand';
import { Crumbs } from '../layout';
import { BIZ } from './Policies';

type Customer = { id: number; firstName: string; lastName: string; email: string; phone: string };
type CourierEvent = { code: string; label: string; text: string; place: string; at: string };
type Tracking = { courier: string; awb: string; url?: string; code: string; label: string; text: string | null; at: string; events: CourierEvent[] };
type Order = { id: number; number: string; status: string; total: number; items: number; placedAt: string; tracking?: Tracking | null };

/** Courier status → step on the order timeline (3 = shipped, 4 = delivered). */
const COURIER_STEP: Record<string, number> = { BK: 3, INT: 3, DRS: 3, UD: 3, DLV: 4, RTO: 3, RDL: 3 };
const whenTime = (s: string) => { const d = new Date(s); return isNaN(+d) ? s : d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); };

function useAccount() {
  const [state, setState] = useState<{ loading: boolean; customer: Customer | null; orders: Order[] }>({ loading: true, customer: null, orders: [] });
  const load = () => fetch('/api/account').then(r => r.json()).then(j => setState({ loading: false, customer: j.customer, orders: j.orders ?? [] })).catch(() => setState(s => ({ ...s, loading: false })));
  useEffect(() => { load(); }, []);
  return { ...state, reload: load };
}

const STATUS: Record<string, { label: string; pill: string; step: number }> = {
  pending: { label: 'Order placed', pill: 'gold', step: 1 },
  pending_payment: { label: 'Awaiting payment', pill: 'gold', step: 0 },
  processing: { label: 'Packed', pill: 'wine', step: 2 },
  completed: { label: 'Delivered', pill: 'ok', step: 4 },
  canceled: { label: 'Cancelled', pill: '', step: 0 },
  closed: { label: 'Closed', pill: '', step: 0 },
  fraud: { label: 'On hold', pill: '', step: 0 },
};
const when = (s: string) => { const d = new Date(s.replace(' ', 'T')); return isNaN(+d) ? s : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }); };

/* ---------------- Order placed ---------------- */
export function Success({ id }: { id: string }) {
  const { placed } = useStore();
  const o = placed && placed.orderId === id ? placed : null;
  useEffect(() => { reportPurchase(id); }, [id]);
  return (
    <section className="screen" data-screen="success" data-clarity-mask="true">
      <div className="sx on-dark"><div className="wrap">
        <div className="sx-mark"><span className="rp" /><span className="rp" /><span className="rp" />
          <span className="sx-check"><svg width="44" height="44" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span></div>
        <p className="eyebrow gold">Thank you</p>
        <h1>Your order is placed.</h1>
        <p style={{ color: 'var(--on-dark-2)', marginTop: 14 }}>Order #{id}. We’ll confirm it with you on WhatsApp before dispatch.</p>
        {o && <div className="sx-card">
          {o.items.map((i, k) => (
            <div className="mini" key={k}><span className="th">{i.image && <img className="pimg" src={i.image} alt="" />}</span><span><b>{i.name}</b><span className="muted">Qty {i.qty}</span></span><span style={{ fontWeight: 600 }}>{fmt(i.lineTotal)}</span></div>
          ))}
          <div className="sumr total"><span>{o.pay}</span><span>{fmt(o.total)}</span></div>
          <p className="row sm ok-t"><Icon n="truck" s={16} /> Ships in 1–2 days from Chennai</p>
        </div>}
        <div className="row" style={{ justifyContent: 'center', marginTop: 28, flexWrap: 'wrap' }}>
          <Go to="track" className="btn btn-gold">Track your orders</Go>
          <Go to="shop" cat="All" className="btn btn-line">Continue shopping</Go>
        </div>
      </div></div>
    </section>
  );
}

/* ---------------- Track ---------------- */
type TrackedOrder = Omit<Order, "id">;

/** One order's progress: status steps, courier, AWB link and courier updates. */
function TrackCard({ o }: { o: TrackedOrder }) {
  const tr = o.tracking;
  const base = STATUS[o.status] ?? { label: o.status, pill: '', step: 1 };
  // Once the parcel is with the courier, its status is the truth (Bagisto calls a shipped prepaid order "completed").
  const s = tr ? { label: tr.label, pill: tr.code === 'DLV' ? 'ok' : 'wine', step: COURIER_STEP[tr.code] ?? 3 } : base;
  const cancelled = !tr && o.status === 'canceled';
  const steps: [string, number][] = [['Order placed', 1], ['Packed', 2], ['Shipped', 3], ['Delivered', 4]];
  return (
    <div className="card"><h2 className="h3">Order #{o.number}</h2><p className="muted sm">Placed {when(o.placedAt)} · {fmt(o.total)} · {o.items} {o.items > 1 ? 'items' : 'item'}</p>
      {cancelled ? <p className="sm"><span className="pill">{s.label}</span> This order was cancelled. Questions? Message us on WhatsApp.</p> : <>
        {tr && <p className="sm"><b>{tr.courier}</b> · AWB {tr.awb} · <span className={`pill ${tr.code === 'DLV' ? 'ok' : 'wine'}`}>{tr.label}</span>{tr.url && <> · <a href={tr.url} target="_blank" rel="noopener noreferrer"><b>Track on the courier’s site</b></a></>}</p>}
        <div className="tl">{steps.map(([label, n]) => {
          const st = s.step >= n ? 'd' : s.step + 1 === n ? 'c' : 'p';
          return <div key={label} className={`tl-i ${st}`}><span className="tl-dot">{st === 'd' && <Icon n="check" s={14} />}</span><div><b>{label}</b><span>{st === 'd' ? 'Done' : st === 'c' ? 'Up next' : ''}</span></div></div>;
        })}</div>
        {tr && tr.events.length > 0 && (
          <div style={{ display: 'grid', gap: 8 }}>
            <b className="sm">Courier updates</b>
            {tr.events.map((e, i) => (
              <div key={i} className="row between sm" style={{ gap: 12, alignItems: 'flex-start', borderTop: '1px solid var(--line)', paddingTop: 8 }}>
                <span><b>{e.label}</b>{e.text && e.text !== e.label ? ` · ${e.text}` : ''}{e.place ? <span className="muted"> · {e.place}</span> : null}</span>
                <span className="muted" style={{ whiteSpace: 'nowrap' }}>{whenTime(e.at)}</span>
              </div>
            ))}
          </div>
        )}
      </>}
    </div>
  );
}

/** Guests: find an order by its number and the mobile number used at checkout. */
function GuestTrack() {
  const [order, setOrder] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<TrackedOrder | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { const q = new URLSearchParams(window.location.search).get('order'); if (q) setOrder(q.replace(/\D/g, '')); }, []);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/aaromaley/track-order', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ order, phone }) });
      if (r.status === 429) { setErr('Too many tries. Please wait a minute and try again.'); setFound(null); return; }
      const j = await r.json();
      if (!r.ok || j.error) { setErr(j.error ?? 'We couldn’t find that order.'); setFound(null); return; }
      setFound({ ...j.order, tracking: j.tracking });
    } catch { setErr('The store is unavailable right now. Please try again.'); } finally { setBusy(false); }
  }
  return (
    <div className="track-grid">
      <form className="card guest-track" onSubmit={submit}>
        <b>Ordered without an account?</b>
        <p className="muted sm">Enter your order number (it’s in your order email and on the confirmation page) and the mobile number you gave at checkout.</p>
        <div className="field"><Label htmlFor="gt-o">Order number</Label><Input id="gt-o" inputMode="numeric" autoComplete="off" required value={order} onChange={e => setOrder(e.target.value.replace(/\D/g, ''))} placeholder="e.g. 1024" /></div>
        <div className="field"><Label htmlFor="gt-p">Mobile number</Label><Input id="gt-p" type="tel" inputMode="numeric" autoComplete="tel-national" required value={phone} onChange={e => setPhone(e.target.value)} placeholder="10-digit mobile number" /></div>
        <button className="btn btn-wine" disabled={busy} style={{ justifySelf: 'start' }}>{busy ? 'Finding your order…' : 'Track order'}</button>
        {err && <p className="sm" role="alert" style={{ color: 'var(--err)' }}>{err}</p>}
        <p className="muted sm">Have an account? <Go to="login" className="link sm">Sign in</Go> to see all your orders.</p>
      </form>
      {found ? <TrackCard o={found} /> : <div className="card"><b>Where to find your order number</b><p className="muted sm">It’s in the subject of your order confirmation email (“Order #…”), on the thank-you page after you paid, and in our WhatsApp message.</p></div>}
    </div>
  );
}

/** /track/<code>: the tracking link from the order email. Shows that one order; no sign-in or order number needed. */
export function TrackByLink({ code }: { code: string }) {
  const [found, setFound] = useState<TrackedOrder | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let live = true;
    fetch(`/api/aaromaley/track-link/${encodeURIComponent(code)}`, { headers: { Accept: 'application/json' } })
      .then(async r => {
        const j = await r.json().catch(() => ({}));
        if (!live) return;
        if (!r.ok || j.error) setErr(j.error ?? 'We couldn’t find that order.'); else setFound({ ...j.order, tracking: j.tracking });
      })
      .catch(() => { if (live) setErr('The store is unavailable right now. Please try again.'); });
    return () => { live = false; };
  }, [code]);
  return (
    <section className="screen" data-screen="track" data-clarity-mask="true"><div className="wrap" style={{ paddingBottom: 80 }}>
      <Crumbs items={[['Home', 'home'], ['Track order']]} />
      <div className="acc-head"><div><h1 className="h1">Track your order</h1><p className="muted">Once your order ships, live courier tracking appears here.</p></div></div>
      {found ? <div style={{ maxWidth: 640 }}><TrackCard o={found} /></div>
        : err ? <div className="card" style={{ maxWidth: 560 }}><b>{err}</b><p className="muted sm">You can also track with your order number and mobile number.</p><Go to="track" className="btn btn-wine" style={{ justifySelf: 'start' }}>Track another way</Go></div>
        : <p className="muted">Finding your order…</p>}
    </div></section>
  );
}

export function Track() {
  const { loading, customer, orders } = useAccount();
  const latest = orders[0];
  return (
    <section className="screen" data-screen="track" data-clarity-mask="true"><div className="wrap" style={{ paddingBottom: 80 }}>
      <Crumbs items={[['Home', 'home'], ['Track order']]} />
      <div className="acc-head"><div><h1 className="h1">Track your order</h1><p className="muted">Once your order ships, live courier tracking appears here.</p></div></div>
      {loading ? <p className="muted">Loading your orders…</p> : !customer ? <GuestTrack /> : !latest ? (
        <div className="card" style={{ maxWidth: 560 }}><b>No orders yet</b><p className="muted sm">When you place an order it will show up here.</p><Go to="shop" cat="All" className="btn btn-wine" style={{ justifySelf: 'start' }}>Start shopping</Go></div>
      ) : (
        <div className="track-grid">
          <TrackCard o={latest} />
          <div className="card"><h2 className="h3">All orders</h2>
            {orders.map(o => <div key={o.id} className="row between" style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}><span><b>#{o.number}</b> <span className={`pill ${o.tracking ? (o.tracking.code === 'DLV' ? 'ok' : 'wine') : STATUS[o.status]?.pill ?? ''}`}>{o.tracking ? o.tracking.label : STATUS[o.status]?.label ?? o.status}</span></span><span className="muted sm">{when(o.placedAt)} · {fmt(o.total)}</span></div>)}
          </div>
        </div>
      )}
    </div></section>
  );
}

/* ---------------- Login / register ---------------- */
export function Login() {
  const { go, setCart, products } = useStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [f, setF] = useState({ firstName: '', lastName: '', email: '', phone: '', password: '' });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF(v => ({ ...v, [k]: e.target.value }));
  const art = products.find(p => p.sku === 'AAR-020') ?? products[0];
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await fetch('/api/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: mode, ...f }) });
      const j = await r.json();
      if (j.error) { toast(j.error); return; }
      toast(`Welcome, ${j.customer.firstName}`);
      const c = await fetch('/api/bag').then(x => x.json()); if (!c.error) setCart(c);
      go('account');
    } catch { toast('The store is unavailable right now. Please try again.'); } finally { setBusy(false); }
  }
  return (
    <section className="screen" data-screen="login" data-clarity-mask="true">
      <div className="login">
        <div className="login-art on-dark">
          {art && <div className="login-photo"><ProductImage p={art} /></div>}
          <p className="login-note">Sign in to see your orders, save addresses and check out faster.</p>
        </div>
        <div className="login-form"><form className="lf" onSubmit={submit}>
          <h1 className="h2">{mode === 'login' ? 'Sign in' : 'Create your account'}</h1>
          {mode === 'register' && <div className="two">
            <div className="field"><Label htmlFor="rf">First name</Label><Input id="rf" autoComplete="given-name" required value={f.firstName} onChange={set('firstName')} /></div>
            <div className="field"><Label htmlFor="rl">Last name</Label><Input id="rl" autoComplete="family-name" required value={f.lastName} onChange={set('lastName')} /></div>
          </div>}
          <div className="field"><Label htmlFor="le">Email</Label><Input id="le" type="email" autoComplete="email" required value={f.email} onChange={set('email')} /></div>
          {mode === 'register' && <div className="field"><Label htmlFor="lp2">Mobile number</Label><Input id="lp2" type="tel" inputMode="numeric" autoComplete="tel-national" required value={f.phone} onChange={set('phone')} /></div>}
          <div className="field"><Label htmlFor="lp">Password</Label><Input id="lp" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={8} required value={f.password} onChange={set('password')} /></div>
          <button className="btn btn-wine btn-block" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
          <div className="or">or</div>
          <button type="button" className="btn btn-line btn-block" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Create an account' : 'I already have an account'}</button>
          <p className="muted sm">Mobile-number sign-in with OTP arrives once SMS sending (DLT registration) is set up.</p>
        </form></div>
      </div>
    </section>
  );
}

/* ---------------- Account ---------------- */
export function Account() {
  const { loading, customer, orders } = useAccount();
  const { go, setCart } = useStore();
  async function logout() {
    await fetch('/api/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'logout' }) });
    setCart({ count: 0, lines: [], coupon: null, subtotal: 0, discount: 0, tax: 0, shipping: 0, grandTotal: 0, shippingMethod: null, paymentMethod: null });
    toast('Signed out'); go('home');
  }
  if (loading) return <section className="screen" data-screen="account" data-clarity-mask="true"><div className="wrap" style={{ padding: '60px 0' }}><p className="muted">Loading your account…</p></div></section>;
  if (!customer) return (
    <section className="screen" data-screen="account" data-clarity-mask="true"><div className="wrap nf">
      <h1 className="h2">Sign in to your account</h1><p className="muted">See your orders, save addresses and check out faster.</p>
      <Go to="login" className="btn btn-wine">Sign in or create an account</Go>
    </div></section>
  );
  return (
    <section className="screen" data-screen="account" data-clarity-mask="true"><div className="wrap">
      <div className="acc-head">
        <div className="row" style={{ gap: 16 }}><div className="avatar">{customer.firstName[0]}</div><div><h1 className="h1" style={{ fontSize: 'clamp(28px,3.4vw,40px)' }}>Namaste, {customer.firstName}</h1><p className="muted sm">{customer.email} · {orders.length} {orders.length === 1 ? 'order' : 'orders'}</p></div></div>
        <button className="btn btn-line" onClick={logout}>Sign out</button>
      </div>
      <Tabs defaultValue="orders" orientation="vertical" className="acc-grid">
        <TabsList className="acc-nav">
          <TabsTrigger value="orders">Orders <span className="pill">{orders.length}</span></TabsTrigger>
          <TabsTrigger value="profile">Profile</TabsTrigger>
        </TabsList>
        <TabsContent value="orders" className="acc-body">
          {orders.length ? orders.map(o => (
            <div key={o.id} className="card orow" style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}>
              <div style={{ minWidth: 0 }}><b>#{o.number}</b> <span className={`pill ${o.tracking ? (o.tracking.code === 'DLV' ? 'ok' : 'wine') : STATUS[o.status]?.pill ?? ''}`}>{o.tracking ? o.tracking.label : STATUS[o.status]?.label ?? o.status}</span><p className="muted sm">Placed {when(o.placedAt)} · {fmt(o.total)} · {o.items} {o.items > 1 ? 'items' : 'item'}</p></div>
              <Go to="track" className="btn btn-line btn-sm">Track</Go>
            </div>
          )) : <div className="card"><b>No orders yet</b><Go to="shop" cat="All" className="btn btn-wine btn-sm" style={{ justifySelf: 'start' }}>Start shopping</Go></div>}
        </TabsContent>
        <TabsContent value="profile" className="acc-body">
          <div className="card"><b>{customer.firstName} {customer.lastName}</b><p className="muted sm">{customer.email}<br />{customer.phone && '+91 ' + customer.phone}</p></div>
        </TabsContent>
      </Tabs>
    </div></section>
  );
}

/* ---------------- Wishlist ---------------- */
export function Wishlist() {
  const { wish, byId } = useStore();
  const l = wish.map(byId).filter(Boolean) as NonNullable<ReturnType<typeof byId>>[];
  return (
    <section className="screen" data-screen="wishlist"><div className="wrap" style={{ paddingBottom: 90 }}>
      <div className="acc-head"><div><h1 className="h1">Wishlist</h1><p className="muted">{l.length} saved {l.length === 1 ? 'piece' : 'pieces'} on this device</p></div><Go to="shop" cat="All" className="link">Keep browsing</Go></div>
      <div className="grid4">
        {l.length ? l.map(p => <ProductCard key={p.id} p={p} />) : (
          <div className="empty"><h3 className="h3">Nothing saved yet</h3><p className="muted">Tap the heart on any piece to keep it here.</p><Go to="shop" cat="All" className="btn btn-wine">Explore the collection</Go></div>
        )}
      </div>
    </div></section>
  );
}

/* ---------------- Bridal ---------------- */
const TIMES = ['11:00 AM', '1:00 PM', '4:00 PM', '6:30 PM'];
const CHECKLIST = ['Wedding saree (Muhurtham)', 'Reception saree', 'Engagement saree', 'Mehendi and haldi outfits', 'Blouse stitching and fall-pico'];
/** The next seven days, starting tomorrow (worked out in the browser, so they are always current). */
const nextDays = () => Array.from({ length: 7 }, (_, i) => { const x = new Date(); x.setDate(x.getDate() + i + 1); return x; });
const dayParts = (x: Date) => [x.toLocaleDateString('en-IN', { weekday: 'short' }), String(x.getDate()), x.toLocaleDateString('en-IN', { month: 'short' })];
export function Bridal() {
  const { products } = useStore();
  const [days, setDays] = useState<Date[]>([]);
  useEffect(() => setDays(nextDays()), []);
  const [d, setD] = useState(0);
  const [t, setT] = useState(2);
  const [have, setHave] = useState<string[]>([CHECKLIST[0]]);
  const [done, setDone] = useState('');
  const bridal = products.filter(p => p.bridal).concat(products.filter(p => !p.bridal && p.silk)).slice(0, 4);
  // The request goes to the shop on WhatsApp, as a ready-written message the customer sends.
  const book = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const day = days[d];
    const s = `${day ? dayParts(day).join(' ') : ''} at ${TIMES[t]}`;
    const msg = [
      'Hello Aaromaley! I would like to book a bridal styling session.',
      `Name: ${String(f.get('bName') ?? '').trim()}`,
      `Wedding date: ${String(f.get('bWed') ?? '').trim() || 'not fixed yet'}`,
      `Preferred session: ${s} (IST)`,
      `WhatsApp: ${String(f.get('bPhone') ?? '').trim()}`,
      have.length ? `Already have: ${have.join(', ')}` : '',
    ].filter(Boolean).join('\n');
    window.open(`${BIZ.wa}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
    setDone(s);
    toast('WhatsApp is open with your request. Press send and we will confirm your session.');
  };
  const scroll = (id: string) => (e: React.MouseEvent) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }); };
  return (
    <section className="screen" data-screen="bridal">
      <div className="bh on-dark">
        <div className="wrap" style={{ position: 'relative' }}>
          
          <h1>For the day<br />you’ll remember.</h1>
          <p>Bridal sarees for your wedding and every function around it, chosen with a personal stylist over video call. Blouse stitching and fall-pico included.</p>
          <div className="row" style={{ justifyContent: 'center', marginTop: 30, flexWrap: 'wrap' }}>
            <a className="btn btn-gold" href="#bookSec" onClick={scroll('bookSec')}>Book a styling session</a>
            <a className="btn btn-line" href="#bridalGrid" onClick={scroll('bridalGrid')}>See the collection</a>
          </div>
        </div>
      </div>
      <div className="sec wrap">
        
        <h2 className="h2" style={{ marginBottom: 34 }}>From first call to wedding morning</h2>
        <div className="proc">
          <div><i>01</i><b>Consult</b><p>A 30-minute video call with a stylist about your functions, colours and budget.</p></div>
          <div><i>02</i><b>Shortlist</b><p>We send a private lookbook of 8–12 pieces, with live drapes on request.</p></div>
          <div><i>03</i><b>Stitch</b><p>Blouses are tailored to your measurements in 10–14 days, with one free alteration.</p></div>
          <div><i>04</i><b>Deliver</b><p>Insured delivery in a keepsake trunk at least 7 days before the wedding.</p></div>
        </div>
      </div>
      <div className="sec wrap" id="bookSec" style={{ paddingTop: 0 }}>
        <div className="book">
          <div style={{ display: 'grid', gap: 18 }}>
            <h2 className="h2">Book a free session</h2>
            <p className="muted">Sessions run on Google Meet or WhatsApp video in English, Tamil, Hindi or Telugu. Bring your mother along.</p>
            <div className="card" style={{ gap: 6 }}><b>Your trousseau checklist</b><p className="muted sm" style={{ marginBottom: 8 }}>Tick off what you already have</p>
              <div className="clist">{CHECKLIST.map((l, i) => (
                <label key={l} htmlFor={'cl' + i}><Checkbox id={'cl' + i} checked={have.includes(l)}
                  onCheckedChange={v => setHave(h => (v ? [...h.filter(x => x !== l), l] : h.filter(x => x !== l)))} /><span>{l}</span></label>
              ))}</div>
            </div>
          </div>
          <form className="card" onSubmit={book} style={{ gap: 18 }}>
            <div><div className="lbl">Choose a date</div><div className="slots">{days.map((x, i) => { const [a, b, m] = dayParts(x); return <button type="button" key={x.toDateString()} className={`slot ${d === i ? 'on' : ''}`} onClick={() => setD(i)}><small>{a}</small><b>{b}</b><small>{m}</small></button>; })}</div></div>
            <div><div className="lbl">Choose a time (IST)</div><div className="slots">{TIMES.map((x, i) => <button type="button" key={x} className={`slot ${t === i ? 'on' : ''}`} onClick={() => setT(i)}><b style={{ font: '600 14px var(--f-b)' }}>{x}</b></button>)}</div></div>
            <div className="two"><div className="field"><Label htmlFor="bName">Your name</Label><Input id="bName" name="bName" required /></div><div className="field"><Label htmlFor="bWed">Wedding date</Label><Input id="bWed" name="bWed" placeholder="e.g. 12 Feb 2027" /></div></div>
            <div className="field"><Label htmlFor="bPhone">WhatsApp number</Label><Input id="bPhone" name="bPhone" type="tel" required /></div>
            <button className="btn btn-wine btn-block" type="submit">{done ? `Sent on WhatsApp · ${done}` : 'Book on WhatsApp'}</button>
            <p className="muted sm" style={{ margin: 0 }}>This opens WhatsApp with your request ready to send to us. We reply to confirm the time.</p>
          </form>
        </div>
      </div>
      <div className="sec wrap" id="bridalGrid" style={{ paddingTop: 0 }}>
        <div className="sec-head"><div><h2 className="h2">Bridal favourites</h2></div><Go to="shop" cat="Bridal" className="link">View all</Go></div>
        <div className="grid4">{bridal.map(p => <ProductCard key={p.id} p={p} />)}</div>
      </div>
    </section>
  );
}

/* ---------------- 404 ---------------- */
export function NotFound() {
  const { setOverlay } = useStore();
  return (
    <section className="screen" data-screen="notfound"><div className="wrap nf">
      <div className="big">404</div>
      <h1 className="h2">We couldn’t find that page.</h1>
      <p className="muted">The link may be old, or the piece may have sold out. Try searching, or start from the collection.</p>
      <AMark style={{ width: 120, height: 110 }} />
      <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center' }}><button className="btn btn-wine" onClick={() => setOverlay('search')}>Search the store</button><Go to="home" className="btn btn-line">Back to home</Go></div>
    </div></section>
  );
}
