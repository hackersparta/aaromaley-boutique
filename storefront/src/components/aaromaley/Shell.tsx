'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { capturePreviewKey } from '@/lib/proof';
import { Toaster } from '@/components/ui/sonner';
import { StoreProvider } from '@/lib/store';
import { fmt, FREE_SHIPPING_FROM, ONLINE_DISCOUNT } from '@/lib/format';
import type { Product } from '@/lib/types';
import { MarkSprite } from './brand';
import { CartSheet, Curtain, Footer, Header, MenuSheet, RecentBuys, RevealObserver, SearchSheet, SizeGuide, TabBar, WhatsAppFab } from './layout';

const MESSAGES = [
  `Free shipping above ${fmt(FREE_SHIPPING_FROM)}`,
  'Cash on delivery across India',
  '7-day return or exchange',
  'Use AAROMALEY10 for 10% off your first order',
  `Pay online and save ${fmt(ONLINE_DISCOUNT)}`,
  'Buy 2, save 5% · Buy 3 or more, save 10%',
];

/** Announcement bar: cycles through the offers, pauses on hover/focus, and sits still for reduced motion. */
function Announce() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setStill(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  useEffect(() => {
    if (paused || still) return;
    const t = setInterval(() => setI(n => (n + 1) % MESSAGES.length), 4500);
    return () => clearInterval(t);
  }, [paused, still]);
  return (
    <div className="announce" aria-live="off"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)} onBlurCapture={() => setPaused(false)}>
      {still
        ? <span>{MESSAGES.slice(0, 2).join(' · ')}</span>
        : <span key={i} className="announce-msg" aria-hidden="true">{MESSAGES[i]}</span>}
      <span className="sr-only">{MESSAGES.join('. ')}</span>
    </div>
  );
}

/** Client shell: global state, header/footer, overlays and the page transition curtain. */
import Analytics from './Analytics';

export default function Shell({ products, children }: { products: Product[]; children: ReactNode }) {
  useEffect(() => { capturePreviewKey(); }, []);
  return (
    <StoreProvider products={products}>
      <MarkSprite />
      <Announce />
      <Header />
      <RevealObserver>{children}</RevealObserver>
      <Footer />
      <WhatsAppFab />
      <RecentBuys />
      <TabBar />
      <CartSheet /><SearchSheet /><MenuSheet /><SizeGuide />
      <Curtain />
      <Analytics />
      <Toaster position="bottom-center" toastOptions={{ classNames: { toast: 'aar-toast', description: 'aar-toast-desc', actionButton: 'aar-toast-action' } }} />
    </StoreProvider>
  );
}
