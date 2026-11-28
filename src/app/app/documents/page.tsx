import Link from 'next/link';
import { FilePlus2, FileText } from 'lucide-react';
import { requireClient } from '@/lib/session';
import { getDict } from '@/i18n';
import { listDocuments } from '@/lib/repo';
import { formatDate, formatMoney, todayIso } from '@/lib/money';
import { DocStatusBadge, Empty } from '@/components/ui';
import { YearSelect } from '@/components/year-select';
import { yearOptions } from '@/lib/years';

type SP = Promise<{ type?: string; year?: string }>;

export default async function DocumentsPage({ searchParams }: { searchParams: SP }) {
  const user = await requireClient();
  const { t, locale } = await getDict(user.locale);
  const sp = await searchParams;
  const type = sp.type === 'quote' ? 'quote' : sp.type === 'invoice' ? 'invoice' : undefined;
  const year = Number(sp.year) || new Date().getFullYear();
  const docs = await listDocuments(user.uid, { type, year });
  const today = todayIso();
  const tab = (v?: string) => `/app/documents?${new URLSearchParams({ ...(v ? { type: v } : {}), year: String(year) })}`;

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>{t.docs.title}</h1></div>
        <div className="page-actions">
          <Link href="/app/documents/new?type=quote" className="btn"><FilePlus2 aria-hidden />{t.docs.newQuote}</Link>
          <Link href="/app/documents/new?type=invoice" className="btn btn-primary"><FileText aria-hidden />{t.docs.newInvoice}</Link>
        </div>
      </div>
      <div className="row-between">
        <nav className="segmented" aria-label={t.docs.title}>
          <Link href={tab()} aria-current={!type ? 'page' : undefined}>{t.docs.filterAll}</Link>
          <Link href={tab('invoice')} aria-current={type === 'invoice' ? 'page' : undefined}>{t.docs.invoices}</Link>
          <Link href={tab('quote')} aria-current={type === 'quote' ? 'page' : undefined}>{t.docs.quotes}</Link>
        </nav>
        <YearSelect years={yearOptions()} value={year} />
      </div>
      <div className="card">
        {docs.length === 0 ? (
          <Empty icon={<FileText aria-hidden />}>{t.common.empty}</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table responsive">
              <thead>
                <tr>
                  <th>{t.docs.number}</th><th>{t.docs.customer}</th><th>{t.docs.issueDate}</th><th>{t.docs.dueDate}</th><th>{t.common.status}</th><th className="right">{t.common.total}</th>
                </tr>
              </thead>
              <tbody>
                {docs.map((d) => (
                  <tr key={d.id}>
                    <td className="primary">
                      <Link href={`/app/documents/${d.id}`}>{d.number || t.docs.status.draft}</Link>
                      <div className="small muted">{d.type === 'invoice' ? t.docs.invoice : t.docs.quote}</div>
                    </td>
                    <td data-label={t.docs.customer}>{d.customer.name}</td>
                    <td data-label={t.docs.issueDate} className="num">{formatDate(d.issueDate)}</td>
                    <td data-label={t.docs.dueDate} className="num hide-sm">{formatDate(d.type === 'quote' ? d.validUntil : d.dueDate)}</td>
                    <td data-label={t.common.status}><DocStatusBadge status={d.status} type={d.type} t={t} overdue={d.type === 'invoice' && d.status === 'issued' && d.dueDate < today} /></td>
                    <td data-label={t.common.total} className="right num primary">{formatMoney(d.total, d.currency, locale)}</td>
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
