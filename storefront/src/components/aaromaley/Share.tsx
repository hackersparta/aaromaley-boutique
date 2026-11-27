'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import type { Product } from '@/lib/types';

const SHARE = '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>';
const Svg = ({ d }: { d: string }) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />;

/** Share a product: the phone's share sheet where available, otherwise WhatsApp and Copy link. */
export default function ShareProduct({ p }: { p: Product }) {
  const [native, setNative] = useState(false);
  useEffect(() => { setNative(typeof navigator !== 'undefined' && typeof navigator.share === 'function'); }, []);
  const url = () => `${window.location.origin}/product/${p.slug}`;
  const text = `${p.name} at Aaromaley Boutique`;
  const share = async () => { try { await navigator.share({ title: p.name, text, url: url() }); } catch { /* closed by the shopper */ } };
  const copy = async () => { try { await navigator.clipboard.writeText(url()); toast('Link copied'); } catch { toast('Couldn’t copy the link'); } };
  return (
    <div className="share-row">
      {native
        ? <button type="button" className="link sm share-btn" onClick={share}><Svg d={SHARE} />Share</button>
        : <>
            <a className="link sm share-btn" href={`https://wa.me/?text=${encodeURIComponent(`${text}: `)}`} target="_blank" rel="noopener noreferrer"
              onClick={e => { e.currentTarget.href = `https://wa.me/?text=${encodeURIComponent(`${text}: ${url()}`)}`; }}><Svg d={SHARE} />Share on WhatsApp</a>
            <button type="button" className="link sm share-btn" onClick={copy}>Copy link</button>
          </>}
    </div>
  );
}
