import 'server-only';
import { listDocuments } from './repo';
import type { Party } from './types';

/** Distinct customers from the client's previous documents – used for autocomplete. */
export async function knownCustomers(uid: string): Promise<Party[]> {
  const docs = await listDocuments(uid);
  const map = new Map<string, Party>();
  for (const d of docs) if (d.customer?.name && !map.has(d.customer.name)) map.set(d.customer.name, d.customer);
  return [...map.values()].slice(0, 200);
}
