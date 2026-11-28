import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getDict } from '@/i18n';
import { getSession } from '@/lib/session';
import { isConfigured } from '@/lib/env';
import { LoginForm } from '@/components/forms/login-form';
import { PublicHeader } from '@/components/public-header';

export const metadata: Metadata = { title: 'Prihlásenie', robots: { index: false } };

export default async function LoginPage() {
  if (!isConfigured()) redirect('/setup');
  const user = await getSession();
  if (user) redirect(user.isAdmin ? '/admin' : '/app');
  const { t } = await getDict();
  return (
    <div className="auth-wrap">
      <PublicHeader t={t} cta={false} />
      <div className="auth-card">
        <div className="card"><div className="card-body"><LoginForm /></div></div>
      </div>
    </div>
  );
}
