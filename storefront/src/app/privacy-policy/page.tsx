import type { Metadata } from "next";
import { PrivacyPolicy } from "@/components/aaromaley/screens/Policies";

export const metadata: Metadata = { title: "Privacy policy" };

export default function Page() {
  return <PrivacyPolicy />;
}
