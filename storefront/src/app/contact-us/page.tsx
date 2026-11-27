import type { Metadata } from "next";
import { ContactUs } from "@/components/aaromaley/screens/Policies";

export const metadata: Metadata = { title: "Contact us" };

export default function Page() {
  return <ContactUs />;
}
