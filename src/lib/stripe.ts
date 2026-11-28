import 'server-only';
import Stripe from 'stripe';
import { env } from './env';

export interface StripeOverview {
  revenue30: number;
  mrr: number;
  activeSubscriptions: number;
  currency: string;
  payments: { id: string; amount: number; currency: string; email: string; created: number; status: string }[];
}

let cache: { at: number; data: StripeOverview } | null = null;

/** Read-only overview. Use a restricted Stripe key with read access to Charges, Subscriptions and Customers. */
export async function stripeOverview(): Promise<StripeOverview | null> {
  if (!env.stripeSecretKey) return null;
  if (cache && Date.now() - cache.at < 5 * 60_000) return cache.data;
  const stripe = new Stripe(env.stripeSecretKey);
  const since = Math.floor(Date.now() / 1000) - 30 * 86400;

  const charges = await stripe.charges.list({ created: { gte: since }, limit: 100 });
  const succeeded = charges.data.filter((c) => c.status === 'succeeded' && !c.refunded);
  const revenue30 = succeeded.reduce((s, c) => s + (c.amount - c.amount_refunded), 0) / 100;

  let mrr = 0, activeSubscriptions = 0;
  for await (const sub of stripe.subscriptions.list({ status: 'active', limit: 100 })) {
    activeSubscriptions++;
    for (const item of sub.items.data) {
      const p = item.price;
      if (!p.recurring || p.unit_amount === null) continue;
      const perMonth = p.recurring.interval === 'year' ? 1 / 12 : p.recurring.interval === 'week' ? 52 / 12 : p.recurring.interval === 'day' ? 30 : 1;
      mrr += ((p.unit_amount * (item.quantity ?? 1)) / 100) * (perMonth / (p.recurring.interval_count || 1));
    }
    if (activeSubscriptions >= 1000) break;
  }

  const data: StripeOverview = {
    revenue30: Math.round(revenue30 * 100) / 100,
    mrr: Math.round(mrr * 100) / 100,
    activeSubscriptions,
    currency: (charges.data[0]?.currency ?? 'eur').toUpperCase(),
    payments: charges.data.slice(0, 12).map((c) => ({
      id: c.id, amount: c.amount / 100, currency: c.currency.toUpperCase(),
      email: c.billing_details?.email ?? c.receipt_email ?? '', created: c.created * 1000, status: c.refunded ? 'refunded' : c.status,
    })),
  };
  cache = { at: Date.now(), data };
  return data;
}
