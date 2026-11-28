import type { Metadata } from 'next';
import { Track } from '@/components/aaromaley/screens/More';

export const metadata: Metadata = { alternates: { canonical: '/track' }, title: 'Track your order' };

export default function Page() {
  return <Track />;
}
