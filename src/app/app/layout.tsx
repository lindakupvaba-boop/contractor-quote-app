import { requireClient } from '@/lib/session';
import { getDict } from '@/i18n';
import { AppShell } from '@/components/shell';

export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  const user = await requireClient();
  const { t } = await getDict(user.locale);
  return <AppShell user={user} t={t} area="client">{children}</AppShell>;
}
