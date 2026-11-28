import type { Metadata } from 'next';
import Shop from '@/components/aaromaley/screens/Shop';
import { parseShopParams } from '@/lib/format';

export const metadata: Metadata = { alternates: { canonical: '/shop' }, title: 'Shop all', description: 'Handwoven sarees, lehengas, kurti sets, co-ords and jewellery from Aaromaley Boutique.' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: Props) {
  const init = parseShopParams(await searchParams);
  // Keyed on the filters so a new deep link (e.g. from the footer) resets the filter state.
  return <Shop key={init.key} cat="All" init={init} />;
}
