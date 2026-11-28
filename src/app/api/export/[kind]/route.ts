import { route, readUid, fileResponse, HttpError } from '@/lib/api';
import { csvResponse } from '@/lib/csv';
import { expensesCsv, invoicesCsv, invoicesZip, ledgerCsv } from '@/lib/exports';
import { getUser } from '@/lib/repo';
import { audit } from '@/lib/audit';
import { rateLimit } from '@/lib/rate-limit';

const KINDS = ['invoices.csv', 'expenses.csv', 'ledger.csv', 'invoices-xml.zip', 'invoices-pdf.zip'] as const;

export const GET = route<{ kind: string }>('user', async ({ req, user, params }) => {
  const kind = params.kind as (typeof KINDS)[number];
  if (!KINDS.includes(kind)) throw new HttpError(404, 'Neznámy export');
  const year = Number(req.nextUrl.searchParams.get('year') ?? new Date().getFullYear());
  if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new HttpError(400, 'Neplatný rok');
  const uid = readUid(req, user);
  if (!(await rateLimit(`export:${user.uid}`, 60, 3600))) throw new HttpError(429, 'Príliš veľa exportov, skúste neskôr');
  const owner = await getUser(uid);
  if (!owner) throw new HttpError(404, 'Používateľ neexistuje');
  const locale = owner.locale ?? 'sk';
  const slug = (owner.business?.ico || owner.name || 'klient').replace(/[^\w-]/g, '_');
  await audit({ actor: user.uid, actorEmail: user.email, action: 'export', target: uid, meta: { kind, year } });

  switch (kind) {
    case 'invoices.csv':
      return csvResponse(`faktury_${slug}_${year}.csv`, await invoicesCsv(uid, year));
    case 'expenses.csv':
      return csvResponse(`vydavky_${slug}_${year}.csv`, await expensesCsv(uid, year, locale));
    case 'ledger.csv':
      return csvResponse(`prijmy_vydavky_${slug}_${year}.csv`, await ledgerCsv(uid, year, locale));
    case 'invoices-xml.zip':
    case 'invoices-pdf.zip': {
      if (!owner.business) throw new HttpError(400, 'Chýbajú údaje o firme');
      const fmt = kind === 'invoices-xml.zip' ? 'xml' : 'pdf';
      return fileResponse(await invoicesZip(uid, year, owner.business, fmt, locale), `faktury_${fmt}_${slug}_${year}.zip`, 'application/zip');
    }
  }
});

/** AI calls and bulk exports can take longer than the default serverless limit (relevant on Vercel). */
export const maxDuration = 60;
