import type { Metadata } from "next";
import { ShippingPolicy } from "@/components/aaromaley/screens/Policies";

export const metadata: Metadata = { alternates: { canonical: '/shipping-policy' }, title: "Shipping policy" };

export default function Page() {
  return <ShippingPolicy />;
}
