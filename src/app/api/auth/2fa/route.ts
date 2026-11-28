import { cookies } from 'next/headers';
import { z } from 'zod';
import { route, body, json, clientIp, HttpError } from '@/lib/api';
import { adminAuth, db } from '@/lib/firebase-admin';
import { decrypt, unseal } from '@/lib/crypto';
import { verifyTotp } from '@/lib/totp';
import { rateLimit } from '@/lib/rate-limit';
import { audit } from '@/lib/audit';
import { cookieOptions, computeIsAdmin, PENDING_2FA_COOKIE, SESSION_COOKIE, SESSION_DAYS } from '@/lib/session';
import type { UserDoc } from '@/lib/types';

const schema = z.object({ code: z.string().trim().regex(/^\d{6}$/) });

export const POST = route('public', async ({ req }) => {
  const { code } = await body(req, schema);
  const store = await cookies();
  const pending = unseal<{ uid: string; idToken: string }>(store.get(PENDING_2FA_COOKIE)?.value);
  if (!pending) throw new HttpError(401, 'Platnosť prihlásenia vypršala', 'expired');
  const ip = clientIp(req);
  if (!(await rateLimit(`2fa:${pending.uid}`, 6, 900))) throw new HttpError(429, 'Príliš veľa pokusov', 'too_many');

  const ref = db().collection('users').doc(pending.uid);
  const user = (await ref.get()).data() as UserDoc | undefined;
  if (!user?.totp?.enabled || !user.totp.secretEnc || user.status !== 'active') throw new HttpError(401, 'Platnosť prihlásenia vypršala', 'expired');
  if (!verifyTotp(decrypt(user.totp.secretEnc), code)) {
    await audit({ actor: pending.uid, actorEmail: user.email, action: 'login.2fa_failed', ip });
    throw new HttpError(401, 'Nesprávny kód', 'invalid_code');
  }

  const sessionCookie = await adminAuth().createSessionCookie(pending.idToken, { expiresIn: SESSION_DAYS * 86400 * 1000 });
  store.delete(PENDING_2FA_COOKIE);
  store.set(SESSION_COOKIE, sessionCookie, cookieOptions(SESSION_DAYS * 86400));
  store.set('lang', user.locale ?? 'sk', { path: '/', maxAge: 31536000, sameSite: 'lax' });
  store.set('theme', user.theme ?? 'light', { path: '/', maxAge: 31536000, sameSite: 'lax' });
  await ref.update({ lastLoginAt: Date.now() });
  await audit({ actor: pending.uid, actorEmail: user.email, action: 'login.success_2fa', ip });
  return json({ redirect: computeIsAdmin(user) ? '/admin' : '/app' });
});
