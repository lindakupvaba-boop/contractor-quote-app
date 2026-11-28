import 'server-only';
import type { Transaction } from 'firebase-admin/firestore';
import { db } from './firebase-admin';
import type { DocType } from './types';

/**
 * Gap-free, per-client, per-year numbering (e.g. 2027/0001, CP-2027/0001).
 * Must run inside a Firestore transaction so two parallel requests can't get the same number.
 */
export async function nextNumber(tx: Transaction, uid: string, type: DocType, year: number) {
  const ref = db().collection('users').doc(uid).collection('counters').doc(`${type}-${year}`);
  const snap = await tx.get(ref);
  const next = ((snap.data()?.value as number | undefined) ?? 0) + 1;
  tx.set(ref, { value: next, updatedAt: Date.now() });
  const seq = String(next).padStart(4, '0');
  return {
    number: type === 'invoice' ? `${year}/${seq}` : `CP-${year}/${seq}`,
    variableSymbol: type === 'invoice' ? `${year}${seq}` : undefined,
  };
}
