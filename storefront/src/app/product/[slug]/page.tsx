import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Product from '@/components/aaromaley/screens/Product';
import { getProduct } from '@/lib/bagisto';

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 60;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProduct((await params).slug).catch(() => null);
  if (!p) return { title: 'Product not found' };
  return {
    title: p.name,
    description: p.shortDescription || `${p.name} — Aaromaley Boutique`,
    alternates: { canonical: `/product/${p.slug}` },
    openGraph: { title: p.name, description: p.shortDescription, images: p.images.slice(0, 1) },
  };
}

export default async function Page({ params }: Props) {
  const p = await getProduct((await params).slug).catch(() => null);
  if (!p) notFound();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    sku: p.sku,
    image: p.images,
    description: p.shortDescription,
    brand: { '@type': 'Brand', name: 'Aaromaley Boutique' },
    offers: { '@type': 'Offer', priceCurrency: 'INR', price: p.price, availability: p.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Product product={p} />
    </>
  );
}
