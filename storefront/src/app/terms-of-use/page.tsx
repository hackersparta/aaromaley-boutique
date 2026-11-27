import type { Metadata } from "next";
import { TermsOfUse } from "@/components/aaromaley/screens/Policies";

export const metadata: Metadata = { title: "Terms of use" };

export default function Page() {
  return <TermsOfUse />;
}
