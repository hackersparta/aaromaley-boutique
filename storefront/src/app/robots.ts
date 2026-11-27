import type { MetadataRoute } from 'next';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

/** /robots.txt — let search engines index the shop, but not carts, checkout, accounts or the admin. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/api/', '/checkout', '/account', '/login', '/order/', '/track', '/wishlist', '/admin', '/razorpay/'] }],
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
