import { requireSession } from "@/lib/auth/guard";
import { AppShell } from "@/components/app-shell/AppShell";
import { countRealCompanies } from "@/lib/data/companies";
import { avatarUrl, findAvatar } from "@/lib/avatar";
import { getPagesContent } from "@/lib/site-content/pages-store";

export default async function AppGroupLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const [realCompanyCount, avatar, pages] = await Promise.all([countRealCompanies(), findAvatar(session.userId), getPagesContent()]);

  return (
    <AppShell role={session.role} permissions={session.permissions} userName={session.name} userEmail={session.email} avatarSrc={avatar ? avatarUrl(session.userId, avatar.mtimeMs) : null} realCompanyCount={realCompanyCount} contact={pages.header}>
      {children}
    </AppShell>
  );
}
