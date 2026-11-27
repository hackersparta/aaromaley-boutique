import type { MetadataRoute } from 'next';
import { getProducts } from '@/lib/bagisto';
import { CAT_SLUGS } from '@/lib/format';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

export const revalidate = 3600; // rebuilt hourly, so new products appear without a deploy

/** /sitemap.xml — home, collections, every product and the policy pages. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const page = (path: string, priority: number, changeFrequency: 'daily' | 'weekly' | 'monthly' = 'weekly') =>
    ({ url: `${SITE}${path}`, lastModified: now, changeFrequency, priority });

  const products = await getProducts().catch(() => []);
  return [
    page('/', 1, 'daily'),
    page('/shop', 0.9, 'daily'),
    page('/bridal', 0.8),
    ...Object.keys(CAT_SLUGS).map(slug => page(`/shop/${slug}`, 0.8, 'daily')),
    ...products.map(p => page(`/product/${p.slug}`, 0.7)),
    ...['contact-us', 'privacy-policy', 'terms-of-use', 'refund-policy', 'shipping-policy', 'grievance-officer'].map(s => page(`/${s}`, 0.3, 'monthly')),
  ];
}
