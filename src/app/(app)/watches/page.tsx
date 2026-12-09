import type { Metadata } from "next";
import { CrmListPage } from "@/components/companies/CrmListPage";
import { tx } from "@/lib/text/t";

export async function generateMetadata(): Promise<Metadata> {
  return { title: tx("app.tab-title.watches", "Watches") };
}

export default function WatchesPage() {
  return <CrmListPage scope="followed" />;
}
