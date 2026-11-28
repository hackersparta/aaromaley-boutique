import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Shop from '@/components/aaromaley/screens/Shop';
import { CAT_SLUGS, parseShopParams } from '@/lib/format';

type Props = { params: Promise<{ category: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = (await params).category;
  const label = CAT_SLUGS[category];
  return label ? { alternates: { canonical: `/shop/${category}` }, title: label, description: `Shop ${label.toLowerCase()} at Aaromaley Boutique — free shipping above ₹1,499 and cash on delivery.` } : {};
}

// Rendered per request so deep links like /shop/sarees?max=2999 are filtered on the server.
export const dynamic = 'force-dynamic';

export default async function Page({ params, searchParams }: Props) {
  const label = CAT_SLUGS[(await params).category];
  if (!label) notFound();
  const init = parseShopParams(await searchParams);
  return <Shop key={init.key} cat={label} init={init} />;
}
