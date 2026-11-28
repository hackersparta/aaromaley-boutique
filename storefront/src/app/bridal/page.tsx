import type { Metadata } from 'next';
import { Bridal } from '@/components/aaromaley/screens/More';

export const metadata: Metadata = { alternates: { canonical: '/bridal' }, title: 'The Bridal Edit' };

export default function Page() {
  return <Bridal />;
}
