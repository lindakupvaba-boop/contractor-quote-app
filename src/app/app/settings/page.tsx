import { requireClient } from '@/lib/session';
import { getDict } from '@/i18n';
import { BusinessForm } from '@/components/forms/business-form';
import { AppearanceCard, SecurityCard } from '@/components/settings-common';

export default async function SettingsPage() {
  const user = await requireClient();
  const { t } = await getDict(user.locale);
  return (
    <div className="page page-narrow">
      <div className="page-header"><div><h1>{t.settings.title}</h1></div></div>
      <section className="card">
        <div className="card-header"><div><h2>{t.settings.business}</h2><p>{t.settings.businessHelp}</p></div></div>
        <div className="card-body"><BusinessForm initial={user.business} /></div>
      </section>
      <AppearanceCard t={t} />
      <SecurityCard t={t} user={user} />
    </div>
  );
}
