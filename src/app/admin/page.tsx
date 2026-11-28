import Link from 'next/link';
import { Users } from 'lucide-react';
import { requireAdmin } from '@/lib/session';
import { getDict } from '@/i18n';
import { listClients, listLeads, pendingReviewCounts } from '@/lib/admin-data';
import { stripeOverview } from '@/lib/stripe';
import { formatDate, formatMoney } from '@/lib/money';
import { Empty, Notice } from '@/components/ui';

export default async function AdminHome() {
  const user = await requireAdmin();
  const { t, locale } = await getDict(user.locale);
  const [clients, leads, stripe] = await Promise.all([listClients(), listLeads(200), stripeOverview().catch(() => null)]);
  const active = clients.filter((c) => c.status === 'active');
  const review = await pendingReviewCounts(active.map((c) => c.uid));
  const reviewTotal = Object.values(review).reduce((s, n) => s + n, 0);
  const since = Date.now() - 30 * 86400_000;
  const newLeads = leads.filter((l) => l.status === 'new').length;
  const leads30 = leads.filter((l) => l.createdAt >= since).length;

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>{t.admin.overview}</h1><p className="sub">{t.admin.title}</p></div>
        <div className="page-actions"><Link href="/admin/clients#novy" className="btn btn-primary">{t.admin.addClient}</Link></div>
      </div>
      {!user.totp?.enabled && <Notice tone="warn" title={t.settings.twoFactor}>{t.admin.no2fa} <Link href="/admin/settings">{t.nav.settings} →</Link></Notice>}
      <div className="stats">
        <Link href="/admin/clients" className="card stat" style={{ color: 'inherit', textDecoration: 'none' }}><div className="label">{t.admin.activeClients}</div><div className="value">{active.length}</div><div className="hint">{clients.length - active.length} {t.admin.disabledCount}</div></Link>
        <div className="card stat"><div className="label">{t.admin.pendingReview}</div><div className="value">{reviewTotal}</div><div className="hint">{t.dashboard.toReviewHint}</div></div>
        <Link href="/admin/leads" className="card stat" style={{ color: 'inherit', textDecoration: 'none' }}><div className="label">{t.admin.newLeads}</div><div className="value">{newLeads}</div><div className="hint">{leads30} {t.admin.leads30}</div></Link>
        <Link href="/admin/revenue" className="card stat" style={{ color: 'inherit', textDecoration: 'none' }}>
          <div className="label">{t.admin.revenue30}</div>
          <div className="value">{stripe ? formatMoney(stripe.revenue30, stripe.currency, locale) : '—'}</div>
          <div className="hint">{stripe ? `${t.admin.mrr}: ${formatMoney(stripe.mrr, stripe.currency, locale)}` : 'Stripe'}</div>
        </Link>
      </div>
      <div className="card">
        <div className="card-header"><h2>{t.admin.clients}</h2><Link href="/admin/clients" className="small">{t.common.more} →</Link></div>
        {clients.length === 0 ? (
          <Empty icon={<Users aria-hidden />}>{t.common.empty}</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table responsive">
              <thead><tr><th>{t.admin.clientName}</th><th>{t.admin.lastLogin}</th><th className="right">{t.admin.docs}</th><th className="right">{t.admin.pendingReview}</th></tr></thead>
              <tbody>
                {clients.slice(0, 10).map((c) => (
                  <tr key={c.uid}>
                    <td className="primary"><Link href={`/admin/clients/${c.uid}`}>{c.business?.name || c.name}</Link><div className="small muted">{c.email}</div></td>
                    <td data-label={t.admin.lastLogin} className="num">{c.lastLoginAt ? formatDate(new Date(c.lastLoginAt).toISOString().slice(0, 10)) : t.admin.never}</td>
                    <td data-label={t.admin.docs} className="right num">{(c.stats?.documents ?? 0) + (c.stats?.expenses ?? 0)}</td>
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
