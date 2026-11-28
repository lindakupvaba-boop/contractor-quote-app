import Link from 'next/link';
import { Receipt } from 'lucide-react';
import { requireClient } from '@/lib/session';
import { getDict } from '@/i18n';
import { getExpense, listExpenses } from '@/lib/repo';
import { formatDate, formatMoney, round2 } from '@/lib/money';
import { Empty, ExpenseStatusBadge, Notice } from '@/components/ui';
import { ExpenseUpload } from '@/components/expense-upload';
import { ExpenseEditor } from '@/components/expense-editor';
import { YearSelect } from '@/components/year-select';
import { yearOptions } from '@/lib/years';

type SP = Promise<{ year?: string; filter?: string; edit?: string }>;

export default async function ExpensesPage({ searchParams }: { searchParams: SP }) {
  const user = await requireClient();
  const { t, locale } = await getDict(user.locale);
  const sp = await searchParams;
  const year = Number(sp.year) || new Date().getFullYear();
  const filter = sp.filter === 'review' ? 'review' : 'all';
  const all = await listExpenses(user.uid, { year });
  const list = filter === 'review' ? all.filter((e) => e.status === 'review') : all;
  const editing = sp.edit && sp.edit !== 'new' ? await getExpense(user.uid, sp.edit).catch(() => null) : null;
  const confirmedTotal = round2(all.filter((e) => e.status === 'confirmed').reduce((s, e) => s + e.total, 0));
  const reviewCount = all.filter((e) => e.status === 'review').length;
  const q = (p: Record<string, string>) => `/app/expenses?${new URLSearchParams({ year: String(year), ...p })}`;

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>{t.expenses.title}</h1><p className="sub">{t.dashboard.expensesHint}: <strong className="num">{formatMoney(confirmedTotal, 'EUR', locale)}</strong></p></div>
      </div>

      {sp.edit === 'new' ? <ExpenseEditor key="new" /> : editing ? <ExpenseEditor key={editing.id} expense={editing} /> : <ExpenseUpload />}

      {reviewCount > 0 && filter === 'all' && !sp.edit && (
        <Notice tone="warn" title={`${t.dashboard.toReview}: ${reviewCount}`}>{t.expenses.reviewHelp} <Link href={q({ filter: 'review' })}>{t.common.more} →</Link></Notice>
      )}

      <div className="row-between">
        <nav className="segmented" aria-label={t.expenses.title}>
          <Link href={q({})} aria-current={filter === 'all' ? 'page' : undefined}>{t.common.all}</Link>
          <Link href={q({ filter: 'review' })} aria-current={filter === 'review' ? 'page' : undefined}>{t.expenses.status.review} ({reviewCount})</Link>
        </nav>
        <YearSelect years={yearOptions()} value={year} />
      </div>

      <div className="card">
        {list.length === 0 ? (
          <Empty icon={<Receipt aria-hidden />}>{t.common.empty}</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table responsive">
              <thead><tr><th>{t.expenses.supplier}</th><th>{t.expenses.issueDate}</th><th>{t.expenses.category}</th><th>{t.common.status}</th><th className="right">{t.expenses.total}</th></tr></thead>
              <tbody>
                {list.map((e) => (
                  <tr key={e.id}>
                    <td className="primary">
                      <Link href={q({ edit: e.id, ...(filter === 'review' ? { filter } : {}) })}>{e.supplierName || '—'}</Link>
                      <div className="small muted">{[t.expenses.source[e.source], e.description].filter(Boolean).join(' · ')}</div>
                    </td>
                    <td data-label={t.expenses.issueDate} className="num">{formatDate(e.issueDate)}</td>
                    <td data-label={t.expenses.category}>{t.expenses.categories[e.category]}</td>
                    <td data-label={t.common.status}><ExpenseStatusBadge status={e.status} t={t} /></td>
                    <td data-label={t.expenses.total} className="right num primary">{formatMoney(e.total, e.currency, locale)}</td>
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
