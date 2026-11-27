'use client';

import { useEffect, type ReactNode } from 'react';
import { capturePreviewKey } from '@/lib/proof';
import { Toaster } from '@/components/ui/sonner';
import { StoreProvider } from '@/lib/store';
import type { Product } from '@/lib/types';
import { MarkSprite } from './brand';
import { CartSheet, Curtain, Footer, Header, MenuSheet, RecentBuys, RevealObserver, SearchSheet, SizeGuide, TabBar, WhatsAppFab } from './layout';

/** Client shell: global state, header/footer, overlays and the page transition curtain. */
export default function Shell({ products, children }: { products: Product[]; children: ReactNode }) {
  useEffect(() => { capturePreviewKey(); }, []);
  return (
    <StoreProvider products={products}>
      <MarkSprite />
      <div className="announce">Free shipping above ₹1,499 and cash on delivery across India</div>
      <Header />
      <RevealObserver>{children}</RevealObserver>
      <Footer />
      <WhatsAppFab />
      <RecentBuys />
      <TabBar />
      <CartSheet /><SearchSheet /><MenuSheet /><SizeGuide />
      <Curtain />
      <Toaster position="bottom-center" toastOptions={{ classNames: { toast: 'aar-toast', description: 'aar-toast-desc', actionButton: 'aar-toast-action' } }} />
    </StoreProvider>
  );
}
