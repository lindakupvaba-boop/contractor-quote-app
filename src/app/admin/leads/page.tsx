import { Megaphone } from 'lucide-react';
import { requireAdmin } from '@/lib/session';
import { getDict } from '@/i18n';
import { listLeads } from '@/lib/admin-data';
import { formatDate } from '@/lib/money';
import { Empty } from '@/components/ui';
import { LeadStatusSelect } from '@/components/admin-forms';

function refHost(ref?: string) {
  if (!ref) return 'priamo';
  try {
    return new URL(ref).hostname || 'odkaz';
  } catch {
    return 'odkaz';
  }
}

export default async function LeadsPage() {
  const user = await requireAdmin();
  const { t } = await getDict(user.locale);
  const leads = await listLeads();
  const since = Date.now() - 90 * 86400_000;
  const bySource = new Map<string, { total: number; converted: number }>();
  for (const l of leads.filter((x) => x.createdAt >= since)) {
    const key = l.utmSource || refHost(l.referrer);
    const v = bySource.get(key) ?? { total: 0, converted: 0 };
    v.total++;
    if (l.status === 'converted') v.converted++;
    bySource.set(key, v);
  }
  const sources = [...bySource.entries()].sort((a, b) => b[1].total - a[1].total);
  return (
    <div className="page">
      <div className="page-header"><div><h1>{t.admin.leads}</h1><p className="sub">Formulár na úvodnej stránke · UTM parametre (utm_source, utm_medium, utm_campaign) sa ukladajú automaticky.</p></div></div>
      <section className="card">
        <div className="card-header"><h2>{t.admin.bySource}</h2></div>
        {sources.length === 0 ? <Empty>{t.common.empty}</Empty> : (
          <table className="table responsive">
            <thead><tr><th>{t.admin.source}</th><th className="right">{t.admin.leads}</th><th className="right">{t.admin.markConverted}</th><th className="right">%</th></tr></thead>
            <tbody>{sources.map(([s, v]) => (
              <tr key={s}><td className="primary">{s}</td><td data-label={t.admin.leads} className="right num">{v.total}</td><td data-label={t.admin.markConverted} className="right num">{v.converted}</td><td data-label="%" className="right num">{Math.round((v.converted / v.total) * 100)} %</td></tr>
            ))}</tbody>
          </table>
        )}
      </section>
      <section className="card">
        {leads.length === 0 ? <Empty icon={<Megaphone aria-hidden />}>{t.common.empty}</Empty> : (
          <div className="table-wrap"><table className="table responsive">
            <thead><tr><th>{t.landing.name}</th><th>{t.common.date}</th><th>{t.admin.source}</th><th>{t.landing.message}</th><th>{t.common.status}</th></tr></thead>
            <tbody>{leads.map((l) => (
              <tr key={l.id}>
                <td className="primary">{l.name}<div className="small"><a href={`mailto:${l.email}`}>{l.email}</a>{l.phone && <> · <a href={`tel:${l.phone}`}>{l.phone}</a></>}</div></td>
                <td data-label={t.common.date} className="num">{formatDate(new Date(l.createdAt).toISOString().slice(0, 10))}</td>
                <td data-label={t.admin.source}>{[l.utmSource, l.utmMedium, l.utmCampaign].filter(Boolean).join(' / ') || '—'}</td>
                <td data-label={t.landing.message} style={{ maxWidth: 320, whiteSpace: 'pre-wrap' }}>{l.message || '—'}</td>
                <td data-label={t.common.status}><LeadStatusSelect id={l.id} status={l.status} /></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}
