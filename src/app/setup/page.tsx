import type { Metadata } from 'next';
import { CheckCircle2, XCircle } from 'lucide-react';
import { getDict } from '@/i18n';
import { redirect } from 'next/navigation';
import { configStatus, isConfigured } from '@/lib/env';
import { PublicHeader } from '@/components/public-header';

export const metadata: Metadata = { title: 'Nastavenie', robots: { index: false } };

/** Shows only which variables are missing – never their values. */
export default async function SetupPage() {
  if (isConfigured()) redirect('/');
  const { t } = await getDict();
  const checks = configStatus();
  return (
    <div className="auth-wrap">
      <PublicHeader t={t} cta={false} />
      <div className="page page-narrow" style={{ padding: '24px 16px', width: '100%' }}>
        <div className="card">
          <div className="card-header"><div><h1>{t.setup.title}</h1><p>{t.setup.help}</p></div></div>
          <table className="table">
            <tbody>
              {checks.map((c) => (
                <tr key={c.key}>
                  <td style={{ width: 28 }}>{c.ok ? <CheckCircle2 width={18} color="var(--ok)" /> : <XCircle width={18} color={c.required ? 'var(--danger)' : 'var(--muted)'} />}</td>
                  <td><span className="mono">{c.key}</span>{!c.required && <span className="muted small"> ({t.common.optional})</span>}<div className="small muted">{c.hint}</div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
