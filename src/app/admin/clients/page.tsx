import Link from 'next/link';
import { Users } from 'lucide-react';
import { requireAdmin } from '@/lib/session';
import { getDict } from '@/i18n';
import { listClients, pendingReviewCounts } from '@/lib/admin-data';
import { formatDate } from '@/lib/money';
import { Empty } from '@/components/ui';
import { AddClientForm } from '@/components/admin-forms';
import { YearSelect } from '@/components/year-select';
import { yearOptions } from '@/lib/years';

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const user = await requireAdmin();
  const { t } = await getDict(user.locale);
  const year = Number((await searchParams).year) || new Date().getFullYear();
  const clients = await listClients();
  const review = await pendingReviewCounts(clients.map((c) => c.uid));
  return (
    <div className="page">
      <div className="page-header">
        <div><h1>{t.admin.clients}</h1><p className="sub">{clients.length}</p></div>
        <div className="page-actions">
          <YearSelect years={yearOptions()} value={year} />
          <a className="btn btn-sm" href={`/api/admin/export?kind=invoices&year=${year}`}>{t.admin.exportAll}: {t.docs.invoices}</a>
          <a className="btn btn-sm" href={`/api/admin/export?kind=expenses&year=${year}`}>{t.admin.exportAll}: {t.nav.expenses}</a>
        </div>
      </div>
      <section className="card" id="novy">
        <div className="card-header"><h2>{t.admin.addClient}</h2></div>
        <div className="card-body"><AddClientForm /></div>
      </section>
      <div className="card">
        {clients.length === 0 ? <Empty icon={<Users aria-hidden />}>{t.common.empty}</Empty> : (
          <div className="table-wrap">
            <table className="table responsive">
              <thead><tr><th>{t.admin.clientName}</th><th>IČO</th><th>{t.common.status}</th><th>2FA</th><th>{t.admin.lastLogin}</th><th className="right">{t.admin.pendingReview}</th></tr></thead>
              <tbody>
                {clients.map((c) => (
                  <tr key={c.uid}>
                    <td className="primary"><Link href={`/admin/clients/${c.uid}`}>{c.business?.name || c.name}</Link><div className="small muted">{c.email}</div></td>
                    <td data-label="IČO" className="mono">{c.business?.ico || '—'}</td>
                    <td data-label={t.common.status}><span className={`badge ${c.status === 'active' ? 'badge-ok' : 'badge-danger'}`}>{c.status === 'active' ? t.admin.statusActive : t.admin.statusDisabled}</span></td>
                    <td data-label="2FA">{c.totp?.enabled ? <span className="badge badge-ok">{t.settings.twoFactorOn}</span> : <span className="badge">{t.settings.twoFactorOff}</span>}</td>
                    <td data-label={t.admin.lastLogin} className="num">{c.lastLoginAt ? formatDate(new Date(c.lastLoginAt).toISOString().slice(0, 10)) : t.admin.never}</td>
                    <td data-label={t.admin.pendingReview} className="right num">{review[c.uid] ? <span className="badge badge-warn">{review[c.uid]}</span> : '0'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
