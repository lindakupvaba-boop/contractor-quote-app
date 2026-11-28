import 'server-only';
import { db } from './firebase-admin';
import type { AuditEntry, Lead, UserDoc } from './types';

export type ClientRow = UserDoc & { uid: string };

export async function listClients(): Promise<ClientRow[]> {
  const snap = await db().collection('users').where('role', '==', 'client').get();
  return snap.docs
    .map((d) => ({ ...(d.data() as UserDoc), uid: d.id }))
    .sort((a, b) => (b.stats?.lastActivityAt ?? b.createdAt) - (a.stats?.lastActivityAt ?? a.createdAt));
}

export async function pendingReviewCounts(uids: string[]): Promise<Record<string, number>> {
  const entries = await Promise.all(
    uids.map(async (uid) => {
      const agg = await db().collection('users').doc(uid).collection('expenses').where('status', '==', 'review').count().get();
      return [uid, agg.data().count] as const;
    }),
  );
  return Object.fromEntries(entries);
}

export async function listLeads(limit = 300): Promise<Lead[]> {
  const snap = await db().collection('leads').orderBy('createdAt', 'desc').limit(limit).get();
  return snap.docs.map((d) => ({ ...(d.data() as Lead), id: d.id }));
}

export async function listAudit(limit = 200): Promise<(AuditEntry & { id: string })[]> {
  const snap = await db().collection('auditLog').orderBy('at', 'desc').limit(limit).get();
  return snap.docs.map((d) => ({ ...(d.data() as AuditEntry), id: d.id }));
}

export const sanitizeClient = (c: ClientRow) => {
  // never ship secrets to the browser
  const { totp, ...rest } = c;
  return { ...rest, twoFactor: !!totp?.enabled };
};
