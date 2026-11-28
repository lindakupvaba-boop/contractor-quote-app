import { cookies } from 'next/headers';
import { z } from 'zod';
import { route, body, json, clientIp, HttpError } from '@/lib/api';
import { adminAuth } from '@/lib/firebase-admin';
import { signInWithPassword } from '@/lib/firebase-rest';
import { passwordSchema } from '@/lib/schemas';
import { rateLimit } from '@/lib/rate-limit';
import { audit } from '@/lib/audit';
import { SESSION_COOKIE } from '@/lib/session';

const schema = z.object({ current: z.string().min(1).max(200), next: passwordSchema });

export const POST = route('user', async ({ req, user }) => {
  const { current, next } = await body(req, schema);
  if (!(await rateLimit(`pwchange:${user.uid}`, 5, 900))) throw new HttpError(429, 'Príliš veľa pokusov', 'too_many');
  const check = await signInWithPassword(user.email, current);
  if (!check.ok) throw new HttpError(400, 'Súčasné heslo nie je správne', 'invalid');
  if (current === next) throw new HttpError(400, 'Nové heslo musí byť iné ako súčasné', 'same');
  await adminAuth().updateUser(user.uid, { password: next });
  // Log out every device; the user signs in again with the new password.
  await adminAuth().revokeRefreshTokens(user.uid);
  (await cookies()).delete(SESSION_COOKIE);
  await audit({ actor: user.uid, actorEmail: user.email, action: 'password.changed', ip: clientIp(req) });
  return json({ redirect: '/login' });
});
