import type { Metadata } from 'next';
import { getDict } from '@/i18n';
import { ForgotForm } from '@/components/forms/login-form';
import { PublicHeader } from '@/components/public-header';

export const metadata: Metadata = { title: 'Obnovenie hesla', robots: { index: false } };

export default async function ForgotPage() {
  const { t } = await getDict();
  return (
    <div className="auth-wrap">
      <PublicHeader t={t} cta={false} />
      <div className="auth-card">
        <div className="card"><div className="card-body"><ForgotForm /></div></div>
      </div>
    </div>
  );
}
