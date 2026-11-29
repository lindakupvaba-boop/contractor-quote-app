import { CheckCircle2, XCircle } from 'lucide-react';
import { requireAdmin } from '@/lib/session';
import { getDict } from '@/i18n';
import { configStatus, env } from '@/lib/env';
import { AppearanceCard, SecurityCard } from '@/components/settings-common';
import { AiTestButton } from '@/components/admin-forms';

export default async function AdminSettings() {
  const user = await requireAdmin();
  const { t } = await getDict(user.locale);
  const checks = configStatus();
  return (
    <div className="page page-narrow">
      <div className="page-header"><div><h1>{t.settings.title}</h1></div></div>
      <SecurityCard t={t} user={user} />
      <AppearanceCard t={t} />
      <section className="card">
        <div className="card-header"><h2>{t.admin.system}</h2></div>
        <table className="table">
          <tbody>
            {checks.map((c) => (
              <tr key={c.key}>
                <td style={{ width: 28 }}>{c.ok ? <CheckCircle2 width={18} color="var(--ok)" aria-label={t.admin.configured} /> : <XCircle width={18} color={c.required ? 'var(--danger)' : 'var(--muted)'} aria-label={t.admin.missing} />}</td>
                <td><span className="mono">{c.key}</span><div className="small muted">{c.hint}</div></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="card-body stack-sm" style={{ borderTop: '1px solid var(--border)' }}>
          <h3>{t.admin.aiStatus}</h3>
          <p className="small muted">
            Poskytovateľ: <strong>{{ gemini: 'Google AI Studio (Gemini)', openrouter: 'OpenRouter (Qwen)', custom: 'Vlastný server', none: '—' }[env.ai.provider]}</strong><br />
            Model: <span className="mono">{env.ai.textModels.join(', ') || 'automaticky najnovší Gemini Flash'}</span><br />
            Limit: {env.ai.dailyLimitPerUser} požiadaviek / klient / deň
          </p>
          {env.ai.apiKey && <AiTestButton />}
        </div>
      </section>
    </div>
  );
}
