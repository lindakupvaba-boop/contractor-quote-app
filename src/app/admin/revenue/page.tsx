import { requireAdmin } from '@/lib/session';
import { getDict } from '@/i18n';
import { stripeOverview } from '@/lib/stripe';
import { formatDate, formatMoney } from '@/lib/money';
import { Empty, Notice } from '@/components/ui';

export default async function RevenuePage() {
  const user = await requireAdmin();
  const { t, locale } = await getDict(user.locale);
  let error: string | null = null;
  const data = await stripeOverview().catch((e: Error) => {
    console.error('stripe', e);
    error = 'Stripe sa nepodarilo načítať – skontrolujte kľúč a jeho oprávnenia (Charges, Subscriptions: čítanie).';
    return null;
  });
  return (
    <div className="page">
      <div className="page-header"><div><h1>{t.nav.revenue}</h1></div></div>
      {error ? <Notice tone="danger">{error}</Notice> : !data ? <Notice tone="info">{t.admin.stripeOff}</Notice> : (
        <>
          <div className="stats">
            <div className="card stat"><div className="label">{t.admin.revenue30}</div><div className="value">{formatMoney(data.revenue30, data.currency, locale)}</div></div>
            <div className="card stat"><div className="label">{t.admin.mrr}</div><div className="value">{formatMoney(data.mrr, data.currency, locale)}</div></div>
            <div className="card stat"><div className="label">{t.admin.subscriptions}</div><div className="value">{data.activeSubscriptions}</div></div>
            <div className="card stat"><div className="label">ARR</div><div className="value">{formatMoney(data.mrr * 12, data.currency, locale)}</div></div>
          </div>
          <section className="card">
            <div className="card-header"><h2>{t.admin.payments}</h2></div>
            {data.payments.length === 0 ? <Empty>{t.common.empty}</Empty> : (
              <table className="table responsive">
                <thead><tr><th>{t.admin.customer}</th><th>{t.common.date}</th><th>{t.common.status}</th><th className="right">{t.admin.amount}</th></tr></thead>
                <tbody>{data.payments.map((p) => (
                  <tr key={p.id}>
                    <td className="primary">{p.email || '—'}</td>
                    <td data-label={t.common.date} className="num">{formatDate(new Date(p.created).toISOString().slice(0, 10))}</td>
                    <td data-label={t.common.status}><span className={`badge ${p.status === 'succeeded' ? 'badge-ok' : p.status === 'refunded' ? 'badge-warn' : 'badge-danger'}`}>{p.status}</span></td>
                    <td data-label={t.admin.amount} className="right num primary">{formatMoney(p.amount, p.currency, locale)}</td>
                  </tr>
                ))}</tbody>
              </table>
            )}
          </section>
        </>
      )}
    </div>
  );
}
