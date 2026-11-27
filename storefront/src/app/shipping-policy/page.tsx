import type { Metadata } from "next";
import { ShippingPolicy } from "@/components/aaromaley/screens/Policies";

export const metadata: Metadata = { title: "Shipping policy" };

export default function Page() {
  return <ShippingPolicy />;
}
