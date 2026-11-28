import 'server-only';
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from './env';

function key(purpose: string): Buffer {
  if (!env.appSecret || env.appSecret.length < 32) throw new Error('APP_SECRET must be set (min. 32 characters).');
  return createHash('sha256').update(`${purpose}:${env.appSecret}`).digest();
}

/** AES-256-GCM, output base64url(iv|tag|ciphertext). Used for TOTP secrets at rest. */
export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key('enc'), iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64url');
}

export function decrypt(token: string): string {
  const raw = Buffer.from(token, 'base64url');
  const decipher = createDecipheriv('aes-256-gcm', key('enc'), raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
}

/** Compact signed token: base64url(json).signature, with expiry. */
export function sign(payload: Record<string, unknown>, ttlSeconds: number): string {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + ttlSeconds * 1000 })).toString('base64url');
  const sig = createHmac('sha256', key('sig')).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verify<T extends Record<string, unknown>>(token: string | undefined): T | null {
  if (!token) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = createHmac('sha256', key('sig')).update(body).digest();
  const given = Buffer.from(sig, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as T & { exp: number };
    return data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/** Encrypted + expiring token (confidential payloads such as a pending ID token during 2FA). */
export function seal(payload: Record<string, unknown>, ttlSeconds: number): string {
  return encrypt(JSON.stringify({ ...payload, exp: Date.now() + ttlSeconds * 1000 }));
}

export function unseal<T extends Record<string, unknown>>(token: string | undefined): T | null {
  if (!token) return null;
  try {
    const data = JSON.parse(decrypt(token)) as T & { exp: number };
    return data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}
