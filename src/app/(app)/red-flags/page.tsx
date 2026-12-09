import type { Metadata } from "next";
import { CrmListPage } from "@/components/companies/CrmListPage";
import { tx } from "@/lib/text/t";

export async function generateMetadata(): Promise<Metadata> {
  return { title: tx("app.tab-title.red-flagged-companies", "Red-flagged companies") };
}

export default function RedFlagsPage() {
  return <CrmListPage scope="redFlagged" />;
}
