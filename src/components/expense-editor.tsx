'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Download, Trash2, X } from 'lucide-react';
import { api, toast } from './client-utils';
import { useI18n } from './i18n';
import { Notice, Spinner } from './ui';
import { todayIso } from '@/lib/money';
import { EXPENSE_CATEGORIES, type Expense } from '@/lib/types';

type Form = {
  supplierName: string; supplierIco: string; supplierDic: string; documentNumber: string; ekasaId: string;
  issueDate: string; total: string; vatAmount: string; currency: 'EUR' | 'CZK'; category: Expense['category'];
  description: string; paymentMethod: '' | 'cash' | 'card' | 'transfer';
};

export function ExpenseEditor({ expense }: { expense?: Expense }) {
  const { t } = useI18n();
  const router = useRouter();
  const isNew = !expense;
  const [f, setF] = useState<Form>({
    supplierName: expense?.supplierName ?? '',
    supplierIco: expense?.supplierIco ?? '',
    supplierDic: expense?.supplierDic ?? '',
    documentNumber: expense?.documentNumber ?? '',
    ekasaId: expense?.ekasaId ?? '',
    issueDate: expense?.issueDate ?? todayIso(),
    total: expense?.total ? String(expense.total) : '',
    vatAmount: expense?.vatAmount ? String(expense.vatAmount) : '',
    currency: expense?.currency ?? 'EUR',
    category: expense?.category ?? 'material',
    description: expense?.description ?? '',
    paymentMethod: expense?.paymentMethod ?? '',
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const num = (s: string) => Number(s.replace(',', '.'));

  const close = () => {
    router.push('/app/expenses');
    router.refresh();
  };

  async function save(confirm: boolean) {
    setBusy(confirm ? 'confirm' : 'save');
    setError(null);
    const payload = {
      supplierName: f.supplierName, supplierIco: f.supplierIco || undefined, supplierDic: f.supplierDic || undefined,
      documentNumber: f.documentNumber || undefined, ekasaId: f.ekasaId || undefined, issueDate: f.issueDate,
      total: num(f.total || '0'), vatAmount: f.vatAmount ? num(f.vatAmount) : undefined, currency: f.currency, category: f.category,
      description: f.description || undefined, paymentMethod: f.paymentMethod || undefined,
    };
    try {
      if (isNew) await api('/api/expenses', 'POST', payload);
      else await api(`/api/expenses/${expense.id}`, 'PUT', { ...payload, confirm });
      toast(t.common.saved);
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
      setBusy(null);
    }
  }

  async function remove() {
    if (!expense || !window.confirm(t.expenses.confirmDelete)) return;
    setBusy('delete');
    try {
      await api(`/api/expenses/${expense.id}`, 'DELETE');
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
      setBusy(null);
    }
  }

  const fileUrl = expense?.file ? `/api/expenses/${expense.id}/file` : null;
  const isImage = expense?.file?.mime.startsWith('image/');
  const confidence = expense?.aiConfidence;

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2>{isNew ? t.expenses.manual : expense.status === 'review' ? t.expenses.review : t.common.edit}</h2>
          {expense?.status === 'review' && (expense.source === 'photo' || expense.source === 'xml') && <p>{t.expenses.reviewHelp}</p>}
        </div>
        <div className="row">
          {confidence && expense?.source === 'photo' && (
            <span className={`badge ${confidence === 'high' ? 'badge-ok' : confidence === 'medium' ? 'badge-warn' : 'badge-danger'}`}>AI: {t.expenses[confidence]}</span>
          )}
          <button type="button" className="btn btn-ghost btn-icon" onClick={close} aria-label={t.common.close}><X aria-hidden /></button>
        </div>
      </div>
      <div className="card-body">
        <div className={fileUrl ? 'layout-split' : ''} style={fileUrl ? { gridTemplateColumns: undefined } : undefined}>
          <div className="stack">
            {error && <Notice tone="danger">{error}</Notice>}
            {expense?.source === 'photo' && !expense.supplierName && expense.total === 0 && <Notice tone="warn">{t.expenses.aiFailed}</Notice>}
            <div className="grid-2">
              <div className="field span-2"><label htmlFor="e-sup">{t.expenses.supplier}</label><input id="e-sup" className="input" value={f.supplierName} onChange={set('supplierName')} required /></div>
              <div className="field"><label htmlFor="e-date">{t.expenses.issueDate}</label><input id="e-date" type="date" className="input" value={f.issueDate} onChange={set('issueDate')} required /></div>
              <div className="field"><label htmlFor="e-cat">{t.expenses.category}</label>
                <select id="e-cat" className="select" value={f.category} onChange={set('category')}>
                  {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{t.expenses.categories[c]}</option>)}
                </select>
              </div>
              <div className="field"><label htmlFor="e-total">{t.expenses.total}</label>
                <div className="row" style={{ flexWrap: 'nowrap' }}>
                  <input id="e-total" className="input num" inputMode="decimal" value={f.total} onChange={set('total')} required />
                  <select className="select" style={{ width: 90 }} value={f.currency} onChange={set('currency')} aria-label="Mena"><option>EUR</option><option>CZK</option></select>
                </div>
              </div>
              <div className="field"><label htmlFor="e-vat">{t.expenses.vat} <span className="muted">({t.common.optional})</span></label><input id="e-vat" className="input num" inputMode="decimal" value={f.vatAmount} onChange={set('vatAmount')} /></div>
              <div className="field span-2"><label htmlFor="e-desc">{t.expenses.description}</label><input id="e-desc" className="input" value={f.description} onChange={set('description')} maxLength={500} /></div>
              <div className="field"><label htmlFor="e-num">{t.expenses.documentNumber}</label><input id="e-num" className="input" value={f.documentNumber} onChange={set('documentNumber')} /></div>
              <div className="field"><label htmlFor="e-pay">{t.expenses.paymentMethod}</label>
                <select id="e-pay" className="select" value={f.paymentMethod} onChange={set('paymentMethod')}>
                  <option value="">—</option>
                  <option value="cash">{t.expenses.payment.cash}</option><option value="card">{t.expenses.payment.card}</option><option value="transfer">{t.expenses.payment.transfer}</option>
                </select>
              </div>
              <div className="field"><label htmlFor="e-ico">{t.expenses.supplierIco}</label><input id="e-ico" className="input" inputMode="numeric" value={f.supplierIco} onChange={set('supplierIco')} /></div>
              <div className="field"><label htmlFor="e-dic">{t.expenses.supplierDic}</label><input id="e-dic" className="input" inputMode="numeric" value={f.supplierDic} onChange={set('supplierDic')} /></div>
              <div className="field span-2"><label htmlFor="e-ekasa">{t.expenses.ekasaId} <span className="muted">({t.common.optional})</span></label><input id="e-ekasa" className="input mono" value={f.ekasaId} onChange={set('ekasaId')} /></div>
            </div>
            <div className="row">
              {isNew || expense.status === 'confirmed' ? (
                <button className="btn btn-primary" onClick={() => save(true)} disabled={!!busy}>{busy ? <Spinner /> : <CheckCircle2 aria-hidden />}{t.common.save}</button>
              ) : (
                <>
                  <button className="btn btn-primary" onClick={() => save(true)} disabled={!!busy}>{busy === 'confirm' ? <Spinner /> : <CheckCircle2 aria-hidden />}{t.expenses.confirm}</button>
                  <button className="btn" onClick={() => save(false)} disabled={!!busy}>{busy === 'save' && <Spinner />}{t.common.save}</button>
                </>
              )}
              <span className="spacer" />
              {!isNew && <button className="btn btn-danger" onClick={remove} disabled={!!busy}><Trash2 aria-hidden />{t.common.delete}</button>}
            </div>
          </div>
          {fileUrl && (
            <aside className="stack-sm">
              {isImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`${fileUrl}?inline=1`} alt={t.expenses.original} className="preview-img" />
              ) : (
                <Notice tone="info">{expense?.source === 'xml' ? t.expenses.archiveNote : expense?.file?.name}</Notice>
              )}
              <a href={fileUrl} className="btn btn-sm"><Download aria-hidden />{t.expenses.original}</a>
            </aside>
          )}
        </div>
      </div>
    </section>
  );
}
