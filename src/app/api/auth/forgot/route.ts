import { z } from 'zod';
import { route, body, json, clientIp } from '@/lib/api';
import { sendPasswordResetEmail } from '@/lib/firebase-rest';
import { rateLimit } from '@/lib/rate-limit';
import { audit } from '@/lib/audit';

const schema = z.object({ email: z.email().max(200).transform((e) => e.toLowerCase().trim()) });

/** Always answers "ok" so the endpoint can't be used to discover which e-mails have an account. */
export const POST = route('public', async ({ req }) => {
  const { email } = await body(req, schema);
  const ip = clientIp(req);
  const allowed = (await rateLimit(`forgot-ip:${ip}`, 10, 3600)) && (await rateLimit(`forgot-email:${email}`, 3, 3600));
  if (allowed) {
    const res = await sendPasswordResetEmail(email, 'sk');
    await audit({ actor: 'anonymous', actorEmail: email, action: 'password.reset_requested', ip, meta: { sent: res.ok } });
  }
  return json({ ok: true });
});
