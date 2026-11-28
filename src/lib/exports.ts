import 'server-only';
import { zipSync, strToU8 } from 'fflate';
import { toCsv, type Cell } from './csv';
import { listDocuments, listExpenses } from './repo';
import { buildUblInvoice } from './ubl';
import { renderDocumentPdf } from './pdf';
import { round2 } from './money';
import type { BusinessProfile, Expense, Locale, SalesDocument } from './types';
import { dictionaries } from '@/i18n';

const STATUS: Record<SalesDocument['status'], string> = { draft: 'koncept', issued: 'neuhradená', paid: 'uhradená', cancelled: 'stornovaná' };

export const invoiceHeader = ['Číslo', 'Dátum vyhotovenia', 'Dátum dodania', 'Splatnosť', 'Odberateľ', 'IČO odberateľa', 'DIČ odberateľa', 'Suma', 'Mena', 'Stav', 'Dátum úhrady', 'VS'];
export const invoiceRow = (d: SalesDocument): Cell[] => [
  d.number, d.issueDate, d.deliveryDate, d.dueDate, d.customer.name, d.customer.ico, d.customer.dic, d.total, d.currency, STATUS[d.status], d.paidAt, d.variableSymbol,
];

export const expenseHeader = ['Dátum', 'Dodávateľ', 'IČO', 'DIČ', 'Číslo dokladu', 'UID eKasa', 'Kategória', 'Popis', 'Suma', 'z toho DPH', 'Mena', 'Úhrada', 'Zdroj'];
export const expenseRow = (e: Expense, locale: Locale = 'sk'): Cell[] => {
  const t = dictionaries[locale].expenses;
  return [
    e.issueDate, e.supplierName, e.supplierIco, e.supplierDic, e.documentNumber, e.ekasaId, t.categories[e.category], e.description,
    e.total, e.vatAmount, e.currency, e.paymentMethod ? t.payment[e.paymentMethod] : '', t.source[e.source],
  ];
};

export async function invoicesCsv(uid: string, year: number) {
  const docs = (await listDocuments(uid, { year, type: 'invoice' })).filter((d) => d.status !== 'draft').reverse();
  return toCsv(invoiceHeader, docs.map(invoiceRow));
}

export async function expensesCsv(uid: string, year: number, locale: Locale) {
  const ex = (await listExpenses(uid, { year })).filter((e) => e.status === 'confirmed').reverse();
  return toCsv(expenseHeader, ex.map((e) => expenseRow(e, locale)));
}

/** Chronological cash-basis overview: paid invoices = income (by payment date), confirmed expenses = expense. */
export async function ledgerCsv(uid: string, year: number, locale: Locale) {
  const [docs, ex] = await Promise.all([listDocuments(uid, { type: 'invoice' }), listExpenses(uid, { year })]);
  const cats = dictionaries[locale].expenses.categories;
  const rows: { date: string; cells: Cell[]; inc: number; exp: number }[] = [];
  for (const d of docs) {
    if (d.status !== 'paid' || !d.paidAt?.startsWith(String(year))) continue;
    rows.push({ date: d.paidAt, inc: d.total, exp: 0, cells: [d.paidAt, d.number, `Úhrada faktúry – ${d.customer.name}`, d.total, null, 'Príjem z podnikania'] });
  }
  for (const e of ex) {
    if (e.status !== 'confirmed') continue;
    rows.push({ date: e.issueDate, inc: 0, exp: e.total, cells: [e.issueDate, e.documentNumber || e.ekasaId || '', `${e.supplierName}${e.description ? ` – ${e.description}` : ''}`, null, e.total, cats[e.category]] });
  }
  rows.sort((a, b) => a.date.localeCompare(b.date));
  const inc = round2(rows.reduce((s, r) => s + r.inc, 0));
  const exp = round2(rows.reduce((s, r) => s + r.exp, 0));
  return toCsv(['Dátum', 'Doklad', 'Popis', 'Príjem', 'Výdavok', 'Kategória'], [
    ...rows.map((r) => r.cells),
    [],
    ['', '', 'SPOLU', inc, exp, ''],
    ['', '', 'ROZDIEL (príjmy – výdavky)', round2(inc - exp), null, ''],
  ]);
}

export async function invoicesZip(uid: string, year: number, business: BusinessProfile, kind: 'xml' | 'pdf', locale: Locale) {
  const docs = (await listDocuments(uid, { year, type: 'invoice' })).filter((d) => d.status !== 'draft');
  const files: Record<string, Uint8Array> = {};
  for (const d of docs) {
    const base = `faktura-${d.number.replace(/\//g, '-')}`;
    files[`${base}.${kind}`] = kind === 'xml' ? strToU8(buildUblInvoice(business, d)) : await renderDocumentPdf(business, d, locale);
  }
  if (!docs.length) files['PRAZDNE.txt'] = strToU8(`V roku ${year} nie sú vystavené žiadne faktúry.`);
  return zipSync(files, { level: kind === 'xml' ? 6 : 0 });
}
