import 'server-only';
import { db } from './firebase-admin';
import type { AuditEntry } from './types';

export async function audit(entry: Omit<AuditEntry, 'at'>) {
  try {
    await db().collection('auditLog').add({ ...entry, at: Date.now() });
  } catch (err) {
    console.error('audit log failed', err);
  }
}
