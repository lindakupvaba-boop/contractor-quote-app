import 'server-only';
import { env } from './env';

/**
 * Firebase Auth REST API, called only from the server. The browser never talks to Firebase
 * directly, which keeps the CSP strict and lets us rate-limit and audit every login attempt.
 */
const emulator = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const BASE = emulator ? `http://${emulator}/identitytoolkit.googleapis.com/v1` : 'https://identitytoolkit.googleapis.com/v1';

async function call<T>(method: string, payload: Record<string, unknown>, locale?: string): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  if (!env.firebase.webApiKey) return { ok: false, error: 'NOT_CONFIGURED' };
  const res = await fetch(`${BASE}/${method}?key=${encodeURIComponent(env.firebase.webApiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(locale ? { 'X-Firebase-Locale': locale } : {}) },
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } };
  if (!res.ok) return { ok: false, error: data.error?.message ?? `HTTP_${res.status}` };
  return { ok: true, data };
}

export const signInWithPassword = (email: string, password: string) =>
  call<{ idToken: string; localId: string; email: string }>('accounts:signInWithPassword', { email, password, returnSecureToken: true });

export const sendPasswordResetEmail = (email: string, locale: string) =>
  call<{ email: string }>('accounts:sendOobCode', { requestType: 'PASSWORD_RESET', email }, locale);

export const sendVerificationEmail = (idToken: string, locale = 'sk') =>
  call<{ email: string }>('accounts:sendOobCode', { requestType: 'VERIFY_EMAIL', idToken }, locale);
