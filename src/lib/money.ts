/** Money helpers. All amounts are stored as numbers rounded to 2 decimals (cents precision). */
export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const lineTotal = (i: { quantity: number; unitPrice: number }) => round2(i.quantity * i.unitPrice);

export const documentTotal = (items: { quantity: number; unitPrice: number }[]) =>
  round2(items.reduce((sum, i) => sum + lineTotal(i), 0));

export function formatMoney(n: number, currency = 'EUR', locale = 'sk') {
  return new Intl.NumberFormat(locale === 'cs' ? 'cs-CZ' : 'sk-SK', { style: 'currency', currency }).format(n);
}

export function formatNumber(n: number, locale = 'sk', digits = 2) {
  return new Intl.NumberFormat(locale === 'cs' ? 'cs-CZ' : 'sk-SK', { minimumFractionDigits: 0, maximumFractionDigits: digits }).format(n);
}

export function formatDate(iso: string | undefined, locale = 'sk') {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  void locale;
  return `${d}. ${m}. ${y}`;
}

export const todayIso = () => new Date().toISOString().slice(0, 10);

export function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
