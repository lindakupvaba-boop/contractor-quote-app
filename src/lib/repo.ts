import 'server-only';
import { FieldValue } from 'firebase-admin/firestore';
import type { z } from 'zod';
import { bucket, db } from './firebase-admin';
import { nextNumber } from './numbering';
import { HttpError } from './api';
import { addDays, documentTotal, round2, todayIso } from './money';
import type { documentInputSchema, expenseInputSchema } from './schemas';
import type { DocStatus, DocType, Expense, SalesDocument, UserDoc } from './types';

type DocInput = z.infer<typeof documentInputSchema>;
type ExpenseInput = z.infer<typeof expenseInputSchema>;

const users = () => db().collection('users');
const docsCol = (uid: string) => users().doc(uid).collection('documents');
const expCol = (uid: string) => users().doc(uid).collection('expenses');

export async function getUser(uid: string): Promise<(UserDoc & { uid: string }) | null> {
  const s = await users().doc(uid).get();
  return s.exists ? { ...(s.data() as UserDoc), uid } : null;
}

async function bumpStats(uid: string, field: 'documents' | 'invoices' | 'expenses', by: number) {
  await users().doc(uid).set({ stats: { [field]: FieldValue.increment(by), lastActivityAt: Date.now() } }, { merge: true });
}

/* ---------------------------- sales documents ---------------------------- */

export async function listDocuments(uid: string, opts: { type?: DocType; year?: number } = {}): Promise<SalesDocument[]> {
  let q: FirebaseFirestore.Query = docsCol(uid);
  if (opts.year) q = q.where('issueDate', '>=', `${opts.year}-01-01`).where('issueDate', '<=', `${opts.year}-12-31`);
  q = q.orderBy('issueDate', 'desc').limit(1000);
  const snap = await q.get();
  const all = snap.docs.map((d) => ({ ...(d.data() as SalesDocument), id: d.id }));
  return opts.type ? all.filter((d) => d.type === opts.type) : all;
}

export async function getDocument(uid: string, id: string): Promise<SalesDocument> {
  if (!/^[\w-]{1,64}$/.test(id)) throw new HttpError(404, 'Doklad sa nenašiel');
  const s = await docsCol(uid).doc(id).get();
  if (!s.exists) throw new HttpError(404, 'Doklad sa nenašiel');
  return { ...(s.data() as SalesDocument), id: s.id };
}

export async function createDocument(uid: string, input: DocInput): Promise<string> {
  const now = Date.now();
  const ref = docsCol(uid).doc();
  const doc: Omit<SalesDocument, 'id'> = {
    ...input,
    number: '',
    status: 'draft',
    total: documentTotal(input.items),
    createdAt: now,
    updatedAt: now,
  };
  await ref.set(doc);
  await bumpStats(uid, 'documents', 1);
  return ref.id;
}

export async function updateDocument(uid: string, id: string, input: DocInput) {
  const current = await getDocument(uid, id);
  if (current.status !== 'draft') throw new HttpError(409, 'Vystavený doklad už nie je možné upravovať. Stornujte ho a vystavte nový.');
  if (current.type !== input.type) throw new HttpError(400, 'Typ dokladu nie je možné zmeniť');
  await docsCol(uid).doc(id).update({ ...input, total: documentTotal(input.items), updatedAt: Date.now() });
}

export async function issueDocument(uid: string, id: string) {
  const ref = docsCol(uid).doc(id);
  await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpError(404, 'Doklad sa nenašiel');
    const d = snap.data() as SalesDocument;
    if (d.status !== 'draft') throw new HttpError(409, 'Doklad už bol vystavený');
    const year = Number(d.issueDate.slice(0, 4));
    const { number, variableSymbol } = await nextNumber(tx, uid, d.type, year);
    tx.update(ref, { number, variableSymbol: variableSymbol ?? FieldValue.delete(), status: 'issued', updatedAt: Date.now() });
  });
  const d = await getDocument(uid, id);
  if (d.type === 'invoice') await bumpStats(uid, 'invoices', 1);
  return d;
}

export async function setDocumentStatus(uid: string, id: string, status: Extract<DocStatus, 'paid' | 'cancelled' | 'issued'>, paidAt?: string) {
  const d = await getDocument(uid, id);
  if (d.status === 'draft') throw new HttpError(409, 'Najprv doklad vystavte');
  if (d.status === 'cancelled') throw new HttpError(409, 'Stornovaný doklad nie je možné meniť');
  await docsCol(uid).doc(id).update({
    status,
    paidAt: status === 'paid' ? paidAt ?? todayIso() : FieldValue.delete(),
    updatedAt: Date.now(),
  });
}

export async function deleteDraft(uid: string, id: string) {
  const d = await getDocument(uid, id);
  if (d.status !== 'draft') throw new HttpError(409, 'Vystavený doklad nie je možné zmazať (číselný rad musí byť úplný). Použite storno.');
  await docsCol(uid).doc(id).delete();
  await bumpStats(uid, 'documents', -1);
}

export async function copyDocument(uid: string, id: string, as: DocType): Promise<string> {
  const src = await getDocument(uid, id);
  const today = todayIso();
  return createDocument(uid, {
    type: as,
    issueDate: today,
    deliveryDate: today,
    dueDate: addDays(today, 14),
    validUntil: as === 'quote' ? addDays(today, 30) : undefined,
    customer: src.customer,
    items: src.items.map(({ estimated, ...i }) => (as === 'invoice' ? i : { ...i, estimated })),
    currency: src.currency,
    note: src.note,
    inclusions: as === 'quote' ? src.inclusions : undefined,
    exclusions: as === 'quote' ? src.exclusions : undefined,
  }).then(async (newId) => {
    if (src.type === 'quote' && as === 'invoice') await docsCol(uid).doc(newId).update({ sourceQuoteId: src.id });
    return newId;
  });
}

/* -------------------------------- expenses ------------------------------- */

export async function listExpenses(uid: string, opts: { year?: number } = {}): Promise<Expense[]> {
  let q: FirebaseFirestore.Query = expCol(uid);
  if (opts.year) q = q.where('issueDate', '>=', `${opts.year}-01-01`).where('issueDate', '<=', `${opts.year}-12-31`);
  const snap = await q.orderBy('issueDate', 'desc').limit(2000).get();
  return snap.docs.map((d) => ({ ...(d.data() as Expense), id: d.id }));
}

export async function getExpense(uid: string, id: string): Promise<Expense> {
  if (!/^[\w-]{1,64}$/.test(id)) throw new HttpError(404, 'Doklad sa nenašiel');
  const s = await expCol(uid).doc(id).get();
  if (!s.exists) throw new HttpError(404, 'Doklad sa nenašiel');
  return { ...(s.data() as Expense), id: s.id };
}

export const newExpenseId = (uid: string) => expCol(uid).doc().id;

export async function saveExpense(uid: string, id: string, data: Partial<Omit<Expense, 'id'>>, isNew: boolean) {
  const now = Date.now();
  const clean = { ...data, total: data.total !== undefined ? round2(data.total) : undefined, updatedAt: now };
  if (isNew) {
    await expCol(uid).doc(id).set({ ...clean, createdAt: now });
    await bumpStats(uid, 'expenses', 1);
  } else {
    await expCol(uid).doc(id).update(clean);
  }
}

export async function updateExpense(uid: string, id: string, input: ExpenseInput, confirm: boolean) {
  await getExpense(uid, id);
  await saveExpense(uid, id, { ...input, ...(confirm ? { status: 'confirmed' as const } : {}) }, false);
}

export async function deleteExpense(uid: string, id: string) {
  const e = await getExpense(uid, id);
  if (e.file?.path) await (await bucket()).file(e.file.path).delete({ ignoreNotFound: true });
  await expCol(uid).doc(id).delete();
  await bumpStats(uid, 'expenses', -1);
}

/* -------------------------------- summary -------------------------------- */

export async function yearSummary(uid: string, year: number) {
  const [docs, expenses] = await Promise.all([listDocuments(uid, { year }), listExpenses(uid, { year })]);
  const invoices = docs.filter((d) => d.type === 'invoice' && d.status !== 'draft' && d.status !== 'cancelled');
  const today = todayIso();
  const paid = invoices.filter((d) => d.status === 'paid');
  const unpaid = invoices.filter((d) => d.status === 'issued');
  const confirmed = expenses.filter((e) => e.status === 'confirmed');
  return {
    income: round2(paid.reduce((s, d) => s + d.total, 0)),
    invoiced: round2(invoices.reduce((s, d) => s + d.total, 0)),
    unpaid: round2(unpaid.reduce((s, d) => s + d.total, 0)),
    unpaidCount: unpaid.length,
    overdueCount: unpaid.filter((d) => d.dueDate < today).length,
    expenses: round2(confirmed.reduce((s, e) => s + e.total, 0)),
    toReview: expenses.filter((e) => e.status === 'review').length,
    recent: docs.slice(0, 6),
  };
}
