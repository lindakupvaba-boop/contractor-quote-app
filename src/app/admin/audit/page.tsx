import { requireAdmin } from '@/lib/session';
import { getDict } from '@/i18n';
import { listAudit } from '@/lib/admin-data';
import { Empty } from '@/components/ui';

const tone = (a: string) => (a.includes('failed') || a.includes('rate_limited') || a.includes('disabled') ? 'badge-danger' : a.startsWith('login') ? 'badge-ok' : '');

export default async function AuditPage() {
  const user = await requireAdmin();
  const { t, locale } = await getDict(user.locale);
  const entries = await listAudit(300);
  const fmt = new Intl.DateTimeFormat(locale === 'cs' ? 'cs-CZ' : 'sk-SK', { dateStyle: 'short', timeStyle: 'medium', timeZone: 'Europe/Bratislava' });
  return (
    <div className="page">
      <div className="page-header"><div><h1>{t.admin.audit}</h1><p className="sub">Posledných 300 udalostí: prihlásenia, zmeny hesla, 2FA, exporty, správa klientov.</p></div></div>
      <div className="card">
        {entries.length === 0 ? <Empty>{t.common.empty}</Empty> : (
          <div className="table-wrap"><table className="table responsive">
            <thead><tr><th>{t.common.date}</th><th>{t.admin.action}</th><th>{t.admin.actor}</th><th>{t.admin.ip}</th><th>Detail</th></tr></thead>
            <tbody>{entries.map((e) => (
              <tr key={e.id}>
                <td className="primary num">{fmt.format(new Date(e.at))}</td>
                <td data-label={t.admin.action}><span className={`badge ${tone(e.action)}`}>{e.action}</span></td>
                <td data-label={t.admin.actor}>{e.actorEmail || e.actor}</td>
                <td data-label={t.admin.ip} className="mono">{e.ip || '—'}</td>
                <td data-label="Detail" className="small muted">{[e.target, e.meta && Object.entries(e.meta).map(([k, v]) => `${k}=${v}`).join(', ')].filter(Boolean).join(' · ') || '—'}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </div>
  );
}
