import { requireAdmin } from '@/lib/session';
import { getDict } from '@/i18n';
import { AppShell } from '@/components/shell';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  const { t } = await getDict(user.locale);
  return <AppShell user={user} t={t} area="admin">{children}</AppShell>;
}
