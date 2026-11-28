import { route, HttpError } from '@/lib/api';
import { csvResponse, toCsv } from '@/lib/csv';
import { db } from '@/lib/firebase-admin';
import { expenseHeader, expenseRow, invoiceHeader, invoiceRow } from '@/lib/exports';
import { listDocuments, listExpenses } from '@/lib/repo';
import { audit } from '@/lib/audit';
import type { UserDoc } from '@/lib/types';

/** One CSV across all clients – handy for the accountant's own processing. */
export const GET = route('admin', async ({ req, user }) => {
  const kind = req.nextUrl.searchParams.get('kind');
  const year = Number(req.nextUrl.searchParams.get('year') ?? new Date().getFullYear());
  if (kind !== 'invoices' && kind !== 'expenses') throw new HttpError(400, 'Neznámy export');
  if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new HttpError(400, 'Neplatný rok');
  const clients = (await db().collection('users').where('role', '==', 'client').get()).docs.map((d) => ({ uid: d.id, ...(d.data() as UserDoc) }));
  const rows = [];
  for (const c of clients) {
    const who = [c.business?.name || c.name, c.business?.ico ?? ''];
    if (kind === 'invoices') {
      for (const d of (await listDocuments(c.uid, { year, type: 'invoice' })).filter((d) => d.status !== 'draft')) rows.push([...who, ...invoiceRow(d)]);
    } else {
      for (const e of (await listExpenses(c.uid, { year })).filter((e) => e.status === 'confirmed')) rows.push([...who, ...expenseRow(e)]);
    }
  }
  await audit({ actor: user.uid, actorEmail: user.email, action: 'export.all_clients', meta: { kind, year } });
  return csvResponse(`vsetci_klienti_${kind}_${year}.csv`, toCsv(['Klient', 'IČO klienta', ...(kind === 'invoices' ? invoiceHeader : expenseHeader)], rows));
});

/** AI calls and bulk exports can take longer than the default serverless limit (relevant on Vercel). */
export const maxDuration = 60;
