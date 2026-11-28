import type { Metadata } from "next";
import { PrivacyPolicy } from "@/components/aaromaley/screens/Policies";

export const metadata: Metadata = { alternates: { canonical: '/privacy-policy' }, title: "Privacy policy" };

export default function Page() {
  return <PrivacyPolicy />;
}
