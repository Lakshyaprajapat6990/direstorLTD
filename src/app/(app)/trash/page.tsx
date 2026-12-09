import type { Metadata } from "next";
import { CrmListPage } from "@/components/companies/CrmListPage";
import { tx } from "@/lib/text/t";

export async function generateMetadata(): Promise<Metadata> {
  return { title: tx("app.tab-title.trash", "Trash") };
}

export default function TrashPage() {
  return <CrmListPage scope="trashed" />;
}
