import 'server-only';
import { db } from './firebase-admin';
import { sha256 } from './crypto';

/**
 * Fixed-window rate limiter stored in Firestore, so it works across multiple server instances.
 * Returns true when the action is allowed.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const ref = db().collection('rateLimits').doc(sha256(key));
  const now = Date.now();
  return db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.data() as { count: number; windowStart: number } | undefined;
    if (!data || now - data.windowStart > windowSeconds * 1000) {
      tx.set(ref, { count: 1, windowStart: now, expiresAt: new Date(now + windowSeconds * 1000) });
      return true;
    }
    if (data.count >= limit) return false;
    tx.update(ref, { count: data.count + 1 });
    return true;
  });
}

export async function resetRateLimit(key: string) {
  await db().collection('rateLimits').doc(sha256(key)).delete().catch(() => undefined);
}
