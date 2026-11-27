import type { Metadata } from 'next';
import { Track } from '@/components/aaromaley/screens/More';

export const metadata: Metadata = { title: 'Track your order' };

export default function Page() {
  return <Track />;
}
