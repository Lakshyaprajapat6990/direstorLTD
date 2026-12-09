import type { Metadata } from "next";
import { CrmListPage } from "@/components/companies/CrmListPage";
import { tx } from "@/lib/text/t";

export async function generateMetadata(): Promise<Metadata> {
  return { title: tx("app.tab-title.saved-companies", "Saved companies") };
}

export default function SavedPage() {
  return <CrmListPage scope="saved" />;
}
