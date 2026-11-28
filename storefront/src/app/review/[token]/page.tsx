import type { Metadata } from 'next';
import Review from '@/components/aaromaley/screens/Review';

type Props = { params: Promise<{ token: string }> };

// Personal review links: never indexed.
export const metadata: Metadata = { title: 'Rate your purchase', robots: { index: false, follow: false } };

export default async function Page({ params }: Props) {
  return <Review token={(await params).token} />;
}
