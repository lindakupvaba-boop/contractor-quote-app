import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { requireAdmin } from '@/lib/session';
import { getDict } from '@/i18n';
import { getUser, listDocuments, listExpenses, yearSummary } from '@/lib/repo';
import { formatDate, formatMoney, todayIso } from '@/lib/money';
import { DocStatusBadge, Empty, ExpenseStatusBadge, Notice } from '@/components/ui';
import { ClientActions } from '@/components/admin-forms';
import { ExportList } from '@/components/export-list';
import { VatThreshold } from '@/components/vat-threshold';
import { YearSelect } from '@/components/year-select';
import { yearOptions } from '@/lib/years';

export default async function ClientDetail({ params, searchParams }: { params: Promise<{ uid: string }>; searchParams: Promise<{ year?: string }> }) {
  const admin = await requireAdmin();
  const { t, locale } = await getDict(admin.locale);
  const { uid } = await params;
  const year = Number((await searchParams).year) || new Date().getFullYear();
  const client = /^[\w-]{1,128}$/.test(uid) ? await getUser(uid) : null;
  if (!client || client.role !== 'client') notFound();
  const [docs, expenses, summary] = await Promise.all([listDocuments(uid, { year }), listExpenses(uid, { year }), yearSummary(uid, year)]);
  const b = client.business;
  const today = todayIso();
  const q = `?uid=${encodeURIComponent(uid)}`;

  return (
    <div className="page">
      <Link href="/admin/clients" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }}><ArrowLeft aria-hidden />{t.common.back}</Link>
      <div className="page-header">
        <div>
          <div className="row"><h1>{b?.name || client.name}</h1><span className={`badge ${client.status === 'active' ? 'badge-ok' : 'badge-danger'}`}>{client.status === 'active' ? t.admin.statusActive : t.admin.statusDisabled}</span></div>
          <p className="sub">{client.email} · {t.admin.lastLogin}: {client.lastLoginAt ? formatDate(new Date(client.lastLoginAt).toISOString().slice(0, 10)) : t.admin.never}</p>
        </div>
        <YearSelect years={yearOptions()} value={year} />
      </div>
      <Notice tone="info">{t.admin.viewAsAdmin}</Notice>

      <div className="stats">
        <div className="card stat"><div className="label">{t.dashboard.income}</div><div className="value">{formatMoney(summary.income, 'EUR', locale)}</div></div>
        <div className="card stat"><div className="label">{t.dashboard.unpaid}</div><div className="value">{formatMoney(summary.unpaid, 'EUR', locale)}</div><div className="hint">{summary.overdueCount} {t.dashboard.overdue}</div></div>
        <div className="card stat"><div className="label">{t.dashboard.expenses}</div><div className="value">{formatMoney(summary.expenses, 'EUR', locale)}</div></div>
        <div className="card stat"><div className="label">{t.dashboard.toReview}</div><div className="value">{summary.toReview}</div></div>
      </div>

      <div className="layout-split">
        <div className="stack">
          <section className="card">
            <div className="card-header"><h2>{t.settings.business}</h2></div>
            <div className="card-body grid-2 small">
              {b ? (
                <>
                  <div><div className="section-title">{t.settings.name}</div><p>{b.name}<br />{b.address.street}<br />{b.address.zip} {b.address.city}</p></div>
                  <div><div className="section-title">IČO / DIČ</div><p className="mono">{b.ico || '—'} / {b.dic || '—'}</p><div className="section-title" style={{ marginTop: 8 }}>IBAN</div><p className="mono">{b.iban || '—'}</p></div>
                  <div className="span-2"><div className="section-title">{t.settings.registry}</div><p>{b.registry || '—'}</p></div>
                  {b.vatPayer && <div className="span-2"><Notice tone="warn">{t.settings.vatPayer}</Notice></div>}
                </>
              ) : <p className="muted">{t.dashboard.profileMissing}</p>}
            </div>
          </section>

          <section className="card">
            <div className="card-header"><h2>{t.docs.title}</h2></div>
            {docs.length === 0 ? <Empty>{t.common.empty}</Empty> : (
              <div className="table-wrap"><table className="table responsive">
                <thead><tr><th>{t.docs.number}</th><th>{t.docs.customer}</th><th>{t.common.status}</th><th className="right">{t.common.total}</th><th /></tr></thead>
                <tbody>{docs.map((d) => (
                  <tr key={d.id}>
                    <td className="primary">{d.number || t.docs.status.draft}<div className="small muted">{d.type === 'invoice' ? t.docs.invoice : t.docs.quote} · {formatDate(d.issueDate)}</div></td>
                    <td data-label={t.docs.customer}>{d.customer.name}</td>
                    <td data-label={t.common.status}><DocStatusBadge status={d.status} type={d.type} t={t} overdue={d.type === 'invoice' && d.status === 'issued' && d.dueDate < today} /></td>
                    <td data-label={t.common.total} className="right num primary">{formatMoney(d.total, d.currency, locale)}</td>
                    <td className="right"><div className="row" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                      <a className="btn btn-sm" href={`/api/documents/${d.id}/pdf${q}`}>PDF</a>
                      {d.type === 'invoice' && d.number && <a className="btn btn-sm" href={`/api/documents/${d.id}/xml${q}`}>XML</a>}
                    </div></td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
          </section>

          <section className="card">
            <div className="card-header"><h2>{t.expenses.title}</h2></div>
            {expenses.length === 0 ? <Empty>{t.common.empty}</Empty> : (
              <div className="table-wrap"><table className="table responsive">
                <thead><tr><th>{t.expenses.supplier}</th><th>{t.expenses.category}</th><th>{t.common.status}</th><th className="right">{t.expenses.total}</th><th /></tr></thead>
                <tbody>{expenses.map((e) => (
                  <tr key={e.id}>
                    <td className="primary">{e.supplierName || '—'}<div className="small muted">{formatDate(e.issueDate)} · {t.expenses.source[e.source]}</div></td>
                    <td data-label={t.expenses.category}>{t.expenses.categories[e.category]}</td>
                    <td data-label={t.common.status}><ExpenseStatusBadge status={e.status} t={t} /></td>
                    <td data-label={t.expenses.total} className="right num primary">{formatMoney(e.total, e.currency, locale)}</td>
                    <td className="right">{e.file && <a className="btn btn-sm" href={`/api/expenses/${e.id}/file${q}`}>{t.expenses.original}</a>}</td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
          </section>
          <h2>{t.exports.title}</h2>
          <ExportList t={t} year={year} uid={uid} />
        </div>
        <aside className="stack">
          <ClientActions uid={uid} status={client.status} twoFactor={!!client.totp?.enabled} notes={client.notes} />
          <VatThreshold turnover={summary.invoiced} t={t} locale={locale} />
        </aside>
      </div>
    </div>
  );
}
