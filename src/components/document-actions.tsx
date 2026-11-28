'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Ban, CheckCircle2, Copy, FileCode2, FileDown, Pencil, Send, Trash2, Undo2, FileText } from 'lucide-react';
import { api, toast } from './client-utils';
import { useI18n } from './i18n';
import { Notice, Spinner } from './ui';
import type { SalesDocument } from '@/lib/types';

export function DocumentActions({ doc, eWarnings }: { doc: SalesDocument; eWarnings: string[] }) {
  const { t } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(action: string, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(action);
    setError(null);
    try {
      const res = await api<{ id?: string }>(`/api/documents/${doc.id}`, 'POST', { action });
      if (res.id) router.push(`/app/documents/${res.id}/edit`);
      else {
        toast(t.common.saved);
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!window.confirm(t.docs.confirmDelete)) return;
    setBusy('delete');
    try {
      await api(`/api/documents/${doc.id}`, 'DELETE');
      router.push('/app/documents');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
      setBusy(null);
    }
  }

  const b = (key: string) => (busy === key ? <Spinner /> : null);
  const isInvoice = doc.type === 'invoice';

  return (
    <div className="stack">
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="card card-body stack-sm">
        {doc.status === 'draft' && (
          <>
            <a href={`/app/documents/${doc.id}/edit`} className="btn btn-block"><Pencil aria-hidden />{t.common.edit}</a>
            <button className="btn btn-primary btn-block" onClick={() => act('issue')} disabled={!!busy}>{b('issue') ?? <Send aria-hidden />}{t.docs.issue}</button>
            <p className="small muted">{t.docs.issueHelp}</p>
          </>
        )}
        <a href={`/api/documents/${doc.id}/pdf`} className="btn btn-block"><FileDown aria-hidden />{t.docs.pdf}</a>
        {isInvoice && doc.status !== 'draft' && (
          <a href={`/api/documents/${doc.id}/xml`} className="btn btn-block"><FileCode2 aria-hidden />{t.docs.xml}</a>
        )}
        {doc.status === 'issued' && (
          <button className="btn btn-block" onClick={() => act('paid')} disabled={!!busy}>{b('paid') ?? <CheckCircle2 aria-hidden />}{isInvoice ? t.docs.markPaid : t.docs.markAccepted}</button>
        )}
        {doc.status === 'paid' && (
          <button className="btn btn-block" onClick={() => act('unpaid')} disabled={!!busy}>{b('unpaid') ?? <Undo2 aria-hidden />}{t.docs.status.issued}</button>
        )}
        {doc.type === 'quote' && doc.status !== 'cancelled' && (
          <button className="btn btn-block" onClick={() => act('toInvoice')} disabled={!!busy}>{b('toInvoice') ?? <FileText aria-hidden />}{t.docs.toInvoice}</button>
        )}
        <button className="btn btn-ghost btn-block" onClick={() => act('duplicate')} disabled={!!busy}>{b('duplicate') ?? <Copy aria-hidden />}{t.docs.duplicate}</button>
        {doc.status === 'draft' ? (
          <button className="btn btn-danger btn-block" onClick={remove} disabled={!!busy}>{b('delete') ?? <Trash2 aria-hidden />}{t.docs.deleteDraft}</button>
        ) : doc.status !== 'cancelled' ? (
          <button className="btn btn-danger btn-block" onClick={() => act('cancel', t.docs.confirmCancel)} disabled={!!busy}>{b('cancel') ?? <Ban aria-hidden />}{t.docs.cancelDoc}</button>
        ) : null}
      </div>
      {isInvoice && doc.status !== 'draft' && eWarnings.length > 0 && (
        <Notice tone="warn" title={t.docs.eWarnings}>
          <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{eWarnings.map((w) => <li key={w}>{w}</li>)}</ul>
        </Notice>
      )}
    </div>
  );
}
