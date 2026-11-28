import type { Metadata } from 'next';
import { TrackByLink } from '@/components/aaromaley/screens/More';

// Personal tracking link from the order email: never indexed.
export const metadata: Metadata = { title: 'Track your order', robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  return <TrackByLink code={(await params).code} />;
}
