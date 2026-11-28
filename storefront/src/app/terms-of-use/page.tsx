import type { Metadata } from "next";
import { TermsOfUse } from "@/components/aaromaley/screens/Policies";

export const metadata: Metadata = { alternates: { canonical: '/terms-of-use' }, title: "Terms of use" };

export default function Page() {
  return <TermsOfUse />;
}
