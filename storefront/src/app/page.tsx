import type { Metadata } from 'next';
import Home from '@/components/aaromaley/screens/Home';
import { getBanners } from '@/lib/bagisto';

export const metadata: Metadata = { alternates: { canonical: '/' } };
export const revalidate = 60;

export default async function Page() {
  return <Home banners={await getBanners()} />;
}
