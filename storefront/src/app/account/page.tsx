import type { Metadata } from 'next';
import { Account } from '@/components/aaromaley/screens/More';

export const metadata: Metadata = { title: 'My account', robots: { index: false } };

export default function Page() {
  return <Account />;
}
