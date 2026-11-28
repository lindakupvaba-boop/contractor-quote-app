import Link from 'next/link';
import { Camera, FilePlus2, FileText } from 'lucide-react';
import { requireClient } from '@/lib/session';
import { getDict } from '@/i18n';
import { yearSummary } from '@/lib/repo';
import { formatDate, formatMoney, todayIso } from '@/lib/money';
import { DocStatusBadge, Empty, Notice } from '@/components/ui';
import { VatThreshold } from '@/components/vat-threshold';

export default async function Dashboard() {
  const user = await requireClient();
  const { t, locale } = await getDict(user.locale);
  const year = new Date().getFullYear();
  const s = await yearSummary(user.uid, year);
  const b = user.business;
  const profileIncomplete = !b?.name || !b.ico || !b.address?.street || !b.iban;
  const today = todayIso();
  const firstName = (user.name || '').split(' ')[0];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>{t.dashboard.hello}{firstName ? `, ${firstName}` : ''}</h1>
          <p className="sub">{t.nav.dashboard} {year}</p>
        </div>
        <div className="page-actions">
          <Link href="/app/expenses" className="btn"><Camera aria-hidden />{t.dashboard.scanReceipt}</Link>
          <Link href="/app/documents/new?type=quote" className="btn"><FilePlus2 aria-hidden />{t.dashboard.newQuote}</Link>
          <Link href="/app/documents/new?type=invoice" className="btn btn-primary"><FileText aria-hidden />{t.dashboard.newInvoice}</Link>
        </div>
      </div>

      {profileIncomplete && (
        <Notice tone="warn" title={t.dashboard.profileMissing}>
          {t.dashboard.profileMissingHelp} <Link href="/app/settings">{t.nav.settings} →</Link>
        </Notice>
      )}

      <div className="stats">
        <div className="card stat"><div className="label">{t.dashboard.income}</div><div className="value">{formatMoney(s.income, 'EUR', locale)}</div><div className="hint">{t.dashboard.incomeHint}</div></div>
        <div className="card stat">
          <div className="label">{t.dashboard.unpaid}</div><div className="value">{formatMoney(s.unpaid, 'EUR', locale)}</div>
          <div className="hint">{t.docs.invoices}: {s.unpaidCount}{s.overdueCount > 0 && <span style={{ color: 'var(--danger)' }}> · {s.overdueCount} {t.dashboard.overdue}</span>}</div>
        </div>
        <div className="card stat"><div className="label">{t.dashboard.expenses}</div><div className="value">{formatMoney(s.expenses, 'EUR', locale)}</div><div className="hint">{t.dashboard.expensesHint}</div></div>
        <Link href="/app/expenses?filter=review" className="card stat" style={{ color: 'inherit', textDecoration: 'none' }}>
          <div className="label">{t.dashboard.toReview}</div><div className="value">{s.toReview}</div><div className="hint">{t.dashboard.toReviewHint}</div>
        </Link>
      </div>

      <div className="layout-split">
        <div className="card">
          <div className="card-header"><h2>{t.dashboard.recent}</h2><Link href="/app/documents" className="small">{t.common.more} →</Link></div>
          {s.recent.length === 0 ? (
            <Empty icon={<FileText aria-hidden />}>{t.common.empty}</Empty>
          ) : (
            <table className="table responsive">
              <tbody>
                {s.recent.map((d) => (
                  <tr key={d.id}>
                    <td className="primary">
                      <Link href={`/app/documents/${d.id}`}>{d.number || (d.type === 'invoice' ? t.docs.invoice : t.docs.quote)}</Link>
                      <div className="small muted">{d.customer.name}</div>
                    </td>
                    <td data-label={t.docs.issueDate} className="num">{formatDate(d.issueDate)}</td>
                    <td data-label={t.common.status}><DocStatusBadge status={d.status} type={d.type} t={t} overdue={d.type === 'invoice' && d.status === 'issued' && d.dueDate < today} /></td>
                    <td data-label={t.common.total} className="right num primary">{formatMoney(d.total, d.currency, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <aside className="stack">
          <VatThreshold turnover={s.invoiced} t={t} locale={locale} />
          <Notice tone="info" title={t.dashboard.eInvoiceTitle}>{t.dashboard.eInvoiceHelp}</Notice>
        </aside>
      </div>
    </div>
  );
}
