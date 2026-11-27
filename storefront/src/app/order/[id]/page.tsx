import type { Metadata } from 'next';
import { Success } from '@/components/aaromaley/screens/More';

export const metadata: Metadata = { title: 'Order placed', robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <Success id={(await params).id} />;
}
