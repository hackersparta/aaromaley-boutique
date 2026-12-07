import type { Metadata, Viewport } from 'next';
import Shell from '@/components/aaromaley/Shell';
import { getProducts } from '@/lib/bagisto';
import type { Product } from '@/lib/types';
import './globals.css';

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  // Meta Business Manager domain verification (Brand safety → Domains). Keep this tag.
  other: { 'facebook-domain-verification': '50ia9y1wh8trbfwkhssweknu8h91vo' },
  title: { default: 'Aaromaley Boutique — Wear Elegance. Live Grace.', template: '%s | Aaromaley Boutique' },
  description: 'Handpicked sarees: tissue silk, Banarasi, Narayanpet, silk cotton and Kanchi cotton, and bridal stone-work sarees. Free shipping above ₹1,499 and cash on delivery across India.',
  icons: {
    icon: [{ url: '/icon-32.png', sizes: '32x32', type: 'image/png' }, { url: '/icon-48.png', sizes: '48x48', type: 'image/png' }, { url: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
    apple: '/apple-icon.png',
  },
  openGraph: { type: 'website', siteName: 'Aaromaley Boutique', locale: 'en_IN', images: [{ url: '/og-image.jpg', width: 1200, height: 630, alt: 'Aaromaley Boutique — Wear Elegance. Live Grace.' }] },
  twitter: { card: 'summary_large_image', images: ['/og-image.jpg'] },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0B231D' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let products: Product[] = [];
  try { products = await getProducts(); } catch (e) { console.error('Catalog unavailable:', (e as Error).message); }
  return (
    <html lang="en-IN">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@400;500;600&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Jost:wght@400;500;600&display=swap" />
      </head>
      <body>
        <Shell products={products}>{children}</Shell>
      </body>
    </html>
  );
}
