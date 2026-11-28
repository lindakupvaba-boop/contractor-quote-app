import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { adminAuth, db } from './firebase-admin';
import { env, isConfigured } from './env';
import type { UserDoc } from './types';

export const SESSION_COOKIE = '__session';
export const PENDING_2FA_COOKIE = '__2fa';
export const SESSION_DAYS = 5;

export const cookieOptions = (maxAgeSeconds: number) => ({
  httpOnly: true,
  secure: env.isProd,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: maxAgeSeconds,
});

export interface SessionUser extends UserDoc {
  uid: string;
  isAdmin: boolean;
}

/** Admin needs BOTH the role in Firestore and the e-mail in ADMIN_EMAILS (defence in depth). */
export const computeIsAdmin = (u: Pick<UserDoc, 'role' | 'email'>) =>
  u.role === 'admin' && env.adminEmails.includes(u.email.toLowerCase());

/** Verifies the session cookie (incl. revocation) once per request. */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  if (!isConfigured()) return null;
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const decoded = await adminAuth().verifySessionCookie(token, true);
    const snap = await db().collection('users').doc(decoded.uid).get();
    if (!snap.exists) return null;
    const data = snap.data() as UserDoc;
    if (data.status !== 'active') return null;
    return { ...data, uid: decoded.uid, isAdmin: computeIsAdmin(data) };
  } catch {
    return null;
  }
});

export async function requireUser(): Promise<SessionUser> {
  if (!isConfigured()) redirect('/setup');
  const user = await getSession();
  if (!user) redirect('/login');
  return user;
}

export async function requireClient(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.isAdmin) redirect('/admin');
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (!user.isAdmin) redirect('/app');
  return user;
}
