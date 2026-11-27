import type { Metadata } from 'next';
import { Login } from '@/components/aaromaley/screens/More';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

export default function Page() {
  return <Login />;
}
