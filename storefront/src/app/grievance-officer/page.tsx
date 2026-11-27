import type { Metadata } from "next";
import { GrievanceOfficer } from "@/components/aaromaley/screens/Policies";

export const metadata: Metadata = { title: "Grievance officer" };

export default function Page() {
  return <GrievanceOfficer />;
}
