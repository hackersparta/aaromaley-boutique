import { notFound, permanentRedirect } from 'next/navigation';
import { getProduct } from '@/lib/bagisto';
import { CAT_SLUGS } from '@/lib/format';

/**
 * Bagisto's own URLs are one segment deep (/{product-url-key} or /{category-slug}).
 * Send those to the storefront's product and category pages; anything else is a 404.
 */
export default async function LegacySlug({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (CAT_SLUGS[slug]) permanentRedirect(`/shop/${slug}`);
  if (slug === 'bridal') permanentRedirect('/bridal');
  const product = await getProduct(slug).catch(() => null);
  if (product) permanentRedirect(`/product/${product.slug}`);
  notFound();
}
