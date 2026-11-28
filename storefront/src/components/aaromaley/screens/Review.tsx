'use client';

/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Go, Icon } from '../brand';

/*
 * "Rate your purchase" page, opened from the email sent a few days after delivery (/review/{token}).
 * The token identifies the order; each piece can be reviewed once. Reviews go live on the product page straight away.
 */
type Item = { productId: number; name: string; image: string | null; reviewed: boolean };
type Data = { order: string; firstName: string; items: Item[] };
const WORDS = ['', 'Not happy', 'Could be better', 'Good', 'Very good', 'Loved it'];

function Stars({ value, onChange, id }: { value: number; onChange: (n: number) => void; id: string }) {
  return (
    <div className="rv-stars" role="radiogroup" aria-labelledby={id}>
      {[1, 2, 3, 4, 5].map(n => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`}
          className={n <= value ? 'on' : ''} onClick={() => onChange(n)}>★</button>
      ))}
      <span className="muted sm">{WORDS[value] ?? ''}</span>
    </div>
  );
}

function ItemForm({ token, it, start, onDone }: { token: string; it: Item; start: number; onDone: () => void }) {
  const [rating, setRating] = useState(start);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const previews = useMemo(() => files.map(f => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach(u => URL.revokeObjectURL(u)), [previews]);

  const pick = (list: FileList | null) => {
    const next = [...files, ...Array.from(list ?? [])].slice(0, 3);
    if ((list?.length ?? 0) + files.length > 3) toast('You can add up to 3 photos.');
    setFiles(next);
  };
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!rating) { toast('Tap a star to rate this piece.'); return; }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('product_id', String(it.productId));
      fd.append('rating', String(rating));
      fd.append('title', title);
      fd.append('comment', comment);
      files.forEach(f => fd.append('images[]', f));
      const r = await fetch(`/api/aaromaley/review/${token}`, { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { toast(j.error ?? 'Couldn’t send your review. Please try again.'); return; }
      toast('Thank you! Your review is now on the product page.');
      onDone();
    } catch { toast('Couldn’t send your review. Please try again.'); } finally { setBusy(false); }
  }
  const lbl = `rv-${it.productId}`;
  return (
    <form className="card rv-form" onSubmit={submit} id={`p-${it.productId}`}>
      <div className="rv-item">
        {it.image ? <img src={it.image} alt="" className="rv-th" /> : <span className="rv-th" />}
        <div><b id={lbl}>{it.name}</b><Stars value={rating} onChange={setRating} id={lbl} /></div>
      </div>
      <div className="field"><Label htmlFor={`t-${it.productId}`}>Headline <span className="muted">(optional)</span></Label>
        <Input id={`t-${it.productId}`} maxLength={120} value={title} onChange={e => setTitle(e.target.value)} placeholder={WORDS[rating] || 'Sum it up in a few words'} /></div>
      <div className="field"><Label htmlFor={`c-${it.productId}`}>Your review <span className="muted">(optional)</span></Label>
        <textarea id={`c-${it.productId}`} className="rv-ta" maxLength={2000} rows={4} value={comment} onChange={e => setComment(e.target.value)}
          placeholder="How is the fabric, colour and drape? Where did you wear it?" /></div>
      <div className="field"><span className="lbl">Photos <span className="muted">(optional, up to 3)</span></span>
        <div className="rv-photos-in">
          {previews.map((u, k) => (
            <span key={u} className="rv-ph"><img src={u} alt={`Photo ${k + 1}`} />
              <button type="button" aria-label={`Remove photo ${k + 1}`} onClick={() => setFiles(f => f.filter((_, i) => i !== k))}><Icon n="x" s={12} /></button></span>
          ))}
          {files.length < 3 && <label className="rv-add"><Icon n="plus" s={18} /><span className="sm">Add photo</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={e => { pick(e.target.files); e.target.value = ''; }} /></label>}
        </div>
      </div>
      <button className="btn btn-wine" disabled={busy} style={{ justifySelf: 'start' }}>{busy ? 'Sending…' : 'Send review'}</button>
    </form>
  );
}

export default function Review({ token }: { token: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState('');
  const [start, setStart] = useState<{ p: number; r: number }>({ p: 0, r: 0 });
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setStart({ p: Number(q.get('p')) || 0, r: Math.min(5, Math.max(0, Number(q.get('r')) || 0)) });
    fetch(`/api/aaromaley/review/${token}`, { headers: { Accept: 'application/json' } })
      .then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error); setData(j); })
      .catch(e => setErr(e instanceof Error && e.message ? e.message : 'This review link is not valid.'));
  }, [token]);
  useEffect(() => { if (data && start.p) document.getElementById(`p-${start.p}`)?.scrollIntoView({ block: 'center' }); }, [data, start.p]);

  const markDone = (pid: number) => setData(d => d && { ...d, items: d.items.map(i => i.productId === pid ? { ...i, reviewed: true } : i) });
  const left = data?.items.filter(i => !i.reviewed).length ?? 0;

  return (
    <section className="screen" data-screen="review" data-clarity-mask="true"><div className="wrap rv-page">
      <h1 className="h1">{data?.firstName ? `Thank you, ${data.firstName}` : 'Rate your purchase'}</h1>
      {err ? <div className="card"><b>{err}</b><p className="muted sm">If you need help, message us on WhatsApp.</p><Go to="home" className="btn btn-wine" style={{ justifySelf: 'start' }}>Go to the shop</Go></div>
        : !data ? <p className="muted">Loading your order…</p>
        : <>
            <p className="muted">Order #{data.order} · {left ? 'Tell other shoppers what you thought. It takes a few seconds.' : 'You’ve reviewed everything. Thank you!'}</p>
            <div className="rv-grid">
              {data.items.map(it => it.reviewed
                ? <div key={it.productId} className="card rv-item">{it.image ? <img src={it.image} alt="" className="rv-th" /> : <span className="rv-th" />}<div><b>{it.name}</b><p className="sm" style={{ color: 'var(--ok)' }}><Icon n="check" s={14} /> Reviewed. Thank you!</p></div></div>
                : <ItemForm key={it.productId} token={token} it={it} start={start.p === it.productId ? start.r : 0} onDone={() => markDone(it.productId)} />)}
            </div>
            {!left && <Go to="shop" cat="All" className="btn btn-line" style={{ justifySelf: 'start' }}>Keep shopping</Go>}
          </>}
    </div></section>
  );
}
