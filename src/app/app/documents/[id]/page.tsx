import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { requireClient } from '@/lib/session';
import { getDict } from '@/i18n';
import { getDocument } from '@/lib/repo';
import { formatDate, formatMoney, formatNumber, lineTotal, todayIso } from '@/lib/money';
import { validateForEInvoice } from '@/lib/ubl';
import { DocumentActions } from '@/components/document-actions';
import { DocStatusBadge } from '@/components/ui';

export default async function DocumentDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireClient();
  const { t, locale } = await getDict(user.locale);
  const { id } = await params;
  const doc = await getDocument(user.uid, id).catch(() => null);
  if (!doc) notFound();
  const warnings = user.business && doc.type === 'invoice' ? validateForEInvoice(user.business, doc).map((w) => w.message) : [];
  const c = doc.customer;

  return (
    <div className="page">
      <Link href="/app/documents" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }}><ArrowLeft aria-hidden />{t.common.back}</Link>
      <div className="page-header">
        <div>
          <div className="row">
            <h1>{doc.type === 'invoice' ? t.docs.invoice : t.docs.quote} {doc.number}</h1>
            <DocStatusBadge status={doc.status} type={doc.type} t={t} overdue={doc.type === 'invoice' && doc.status === 'issued' && doc.dueDate < todayIso()} />
          </div>
          <p className="sub">{c.name}</p>
        </div>
        <div className="value num" style={{ fontSize: '1.75rem', fontWeight: 700 }}>{formatMoney(doc.total, doc.currency, locale)}</div>
      </div>
      <div className="layout-split">
        <div className="stack">
          <div className="card card-body grid-3">
            <div><div className="section-title">{t.docs.customer}</div>
              <p style={{ marginTop: 6 }}><strong>{c.name}</strong><br />{c.address.street}<br />{[c.address.zip, c.address.city].filter(Boolean).join(' ')}</p>
              <p className="small muted" style={{ marginTop: 4 }}>{[c.ico && `${t.docs.ico} ${c.ico}`, c.dic && `${t.docs.dic} ${c.dic}`].filter(Boolean).join(' · ')}</p>
            </div>
            <div><div className="section-title">{t.docs.issueDate}</div><p className="num" style={{ marginTop: 6 }}>{formatDate(doc.issueDate)}</p>
              {doc.type === 'invoice' && <><div className="section-title" style={{ marginTop: 12 }}>{t.docs.deliveryDate}</div><p className="num" style={{ marginTop: 6 }}>{formatDate(doc.deliveryDate)}</p></>}
            </div>
            <div><div className="section-title">{doc.type === 'invoice' ? t.docs.dueDate : t.docs.validUntil}</div><p className="num" style={{ marginTop: 6 }}>{formatDate(doc.type === 'invoice' ? doc.dueDate : doc.validUntil)}</p>
              {doc.variableSymbol && <><div className="section-title" style={{ marginTop: 12 }}>VS</div><p className="mono" style={{ marginTop: 6 }}>{doc.variableSymbol}</p></>}
            </div>
          </div>
          <div className="card">
            <div className="table-wrap">
              <table className="table responsive">
                <thead><tr><th>{t.docs.description}</th><th className="right">{t.docs.quantity}</th><th>{t.docs.unit}</th><th className="right">{t.docs.unitPrice}</th><th className="right">{t.docs.lineTotal}</th></tr></thead>
                <tbody>
                  {doc.items.map((i, idx) => (
                    <tr key={idx}>
                      <td className="primary">{i.description}{i.estimated && doc.type === 'quote' && <span className="badge badge-warn" style={{ marginLeft: 6 }}>{t.docs.estimated}</span>}</td>
                      <td data-label={t.docs.quantity} className="right num">{formatNumber(i.quantity, locale, 3)}</td>
                      <td data-label={t.docs.unit}>{i.unit}</td>
                      <td data-label={t.docs.unitPrice} className="right num">{formatMoney(i.unitPrice, doc.currency, locale)}</td>
                      <td data-label={t.docs.lineTotal} className="right num primary">{formatMoney(lineTotal(i), doc.currency, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card-body row-between" style={{ borderTop: '1px solid var(--border)' }}>
              <span className="small muted">{t.docs.vatNote}</span>
              <span className="grand num" style={{ fontSize: '1.25rem', fontWeight: 700 }}>{formatMoney(doc.total, doc.currency, locale)}</span>
            </div>
          </div>
          {(doc.inclusions?.length || doc.exclusions?.length || doc.note) ? (
            <div className="card card-body grid-2">
              {!!doc.inclusions?.length && <div><div className="section-title">{t.docs.inclusions}</div><ul>{doc.inclusions.map((x) => <li key={x}>{x}</li>)}</ul></div>}
              {!!doc.exclusions?.length && <div><div className="section-title">{t.docs.exclusions}</div><ul>{doc.exclusions.map((x) => <li key={x}>{x}</li>)}</ul></div>}
              {doc.note && <div className="span-2"><div className="section-title">{t.docs.note}</div><p style={{ marginTop: 6, whiteSpace: 'pre-wrap' }}>{doc.note}</p></div>}
            </div>
          ) : null}
        </div>
        <aside><DocumentActions doc={doc} eWarnings={warnings} /></aside>
      </div>
    </div>
  );
}
