import type { Metadata } from "next";
import { RefundPolicy } from "@/components/aaromaley/screens/Policies";

export const metadata: Metadata = { alternates: { canonical: '/refund-policy' }, title: "Refund and return policy" };

export default function Page() {
  return <RefundPolicy />;
}
