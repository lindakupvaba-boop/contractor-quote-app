import { cookies } from 'next/headers';
import { z } from 'zod';
import { route, body, json, clientIp, HttpError } from '@/lib/api';
import { adminAuth, db } from '@/lib/firebase-admin';
import { sendVerificationEmail, signInWithPassword } from '@/lib/firebase-rest';
import { rateLimit, resetRateLimit } from '@/lib/rate-limit';
import { seal } from '@/lib/crypto';
import { audit } from '@/lib/audit';
import { env } from '@/lib/env';
import { cookieOptions, computeIsAdmin, PENDING_2FA_COOKIE, SESSION_COOKIE, SESSION_DAYS } from '@/lib/session';
import type { UserDoc } from '@/lib/types';

const schema = z.object({ email: z.email().max(200).transform((e) => e.toLowerCase().trim()), password: z.string().min(1).max(200) });

export const POST = route('public', async ({ req }) => {
  const { email, password } = await body(req, schema);
  const ip = clientIp(req);

  const [ipOk, emailOk] = await Promise.all([rateLimit(`login-ip:${ip}`, 30, 900), rateLimit(`login-email:${email}`, 8, 900)]);
  if (!ipOk || !emailOk) {
    await audit({ actor: 'anonymous', actorEmail: email, action: 'login.rate_limited', ip });
    throw new HttpError(429, 'Príliš veľa pokusov', 'too_many');
  }

  const res = await signInWithPassword(email, password);
  if (!res.ok) {
    await audit({ actor: 'anonymous', actorEmail: email, action: 'login.failed', ip, meta: { reason: res.error.slice(0, 60) } });
    if (res.error.startsWith('USER_DISABLED')) throw new HttpError(403, 'Účet je deaktivovaný', 'disabled');
    if (res.error.startsWith('TOO_MANY_ATTEMPTS')) throw new HttpError(429, 'Príliš veľa pokusov', 'too_many');
    throw new HttpError(401, 'Nesprávne prihlasovacie údaje', 'invalid');
  }
  const uid = res.data.localId;
  const ref = db().collection('users').doc(uid);
  const snap = await ref.get();
  const isAdminEmail = env.adminEmails.includes(email);
  let user = snap.data() as UserDoc | undefined;

  if (!user) {
    // Accounts are created by the admin. The only exception is bootstrapping the admin account itself.
    if (!isAdminEmail) {
      await audit({ actor: uid, actorEmail: email, action: 'login.no_profile', ip });
      throw new HttpError(403, 'Účet nemá prístup', 'disabled');
    }
    user = { email, name: email.split('@')[0], role: 'admin', status: 'active', locale: 'sk', theme: 'light', createdAt: Date.now() };
    await ref.set(user);
  } else if (isAdminEmail && user.role !== 'admin') {
    await ref.update({ role: 'admin' });
    user.role = 'admin';
  }
  if (user.status !== 'active') {
    await audit({ actor: uid, actorEmail: email, action: 'login.disabled', ip });
    throw new HttpError(403, 'Účet je deaktivovaný', 'disabled');
  }

  // Firebase allows self sign-up with the public Web API key, so an admin must prove they own the
  // mailbox once. Otherwise someone could register the admin e-mail before the real admin does.
  if (computeIsAdmin(user) && !(await adminAuth().getUser(uid)).emailVerified) {
    await sendVerificationEmail(res.data.idToken, user.locale ?? 'sk');
    await audit({ actor: uid, actorEmail: email, action: 'login.admin_verify_email_sent', ip });
    throw new HttpError(403, 'Potvrďte e-mail', 'verify_email');
  }

  await resetRateLimit(`login-email:${email}`);
  const store = await cookies();

  if (user.totp?.enabled) {
    store.set(PENDING_2FA_COOKIE, seal({ uid, idToken: res.data.idToken }, 300), cookieOptions(300));
    return json({ twoFactor: true });
  }

  const sessionCookie = await adminAuth().createSessionCookie(res.data.idToken, { expiresIn: SESSION_DAYS * 86400 * 1000 });
  store.set(SESSION_COOKIE, sessionCookie, cookieOptions(SESSION_DAYS * 86400));
  store.set('lang', user.locale ?? 'sk', { path: '/', maxAge: 31536000, sameSite: 'lax' });
  store.set('theme', user.theme ?? 'light', { path: '/', maxAge: 31536000, sameSite: 'lax' });
  await ref.update({ lastLoginAt: Date.now() });
  await audit({ actor: uid, actorEmail: email, action: 'login.success', ip });
  return json({ redirect: computeIsAdmin(user) ? '/admin' : '/app' });
});
