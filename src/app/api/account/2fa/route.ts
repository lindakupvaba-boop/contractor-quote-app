import QRCode from 'qrcode';
import { z } from 'zod';
import { route, body, json, clientIp, HttpError } from '@/lib/api';
import { db } from '@/lib/firebase-admin';
import { decrypt, encrypt } from '@/lib/crypto';
import { generateSecret, otpauthUrl, verifyTotp } from '@/lib/totp';
import { rateLimit } from '@/lib/rate-limit';
import { audit } from '@/lib/audit';

const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('setup') }),
  z.object({ action: z.literal('enable'), code: z.string().trim().regex(/^\d{6}$/) }),
  z.object({ action: z.literal('disable'), code: z.string().trim().regex(/^\d{6}$/) }),
]);

export const POST = route('user', async ({ req, user }) => {
  const input = await body(req, schema);
  const ref = db().collection('users').doc(user.uid);
  const ip = clientIp(req);

  if (input.action === 'setup') {
    if (user.totp?.enabled) throw new HttpError(409, '2FA je už zapnuté');
    const secret = generateSecret();
    await ref.set({ totp: { enabled: false, pendingSecretEnc: encrypt(secret) } }, { merge: true });
    const url = otpauthUrl(secret, user.email, 'Klientsky portal');
    return json({ secret, qr: await QRCode.toDataURL(url, { margin: 1, width: 220 }) });
  }

  if (!(await rateLimit(`2fa-manage:${user.uid}`, 8, 900))) throw new HttpError(429, 'Príliš veľa pokusov', 'too_many');

  if (input.action === 'enable') {
    const pending = user.totp?.pendingSecretEnc;
    if (!pending) throw new HttpError(400, 'Najprv vygenerujte QR kód');
    const secret = decrypt(pending);
    if (!verifyTotp(secret, input.code)) throw new HttpError(400, 'Nesprávny kód', 'invalid_code');
    await ref.update({ totp: { enabled: true, secretEnc: encrypt(secret) } });
    await audit({ actor: user.uid, actorEmail: user.email, action: '2fa.enabled', ip });
    return json({ ok: true });
  }

  if (!user.totp?.enabled || !user.totp.secretEnc) throw new HttpError(400, '2FA nie je zapnuté');
  if (!verifyTotp(decrypt(user.totp.secretEnc), input.code)) throw new HttpError(400, 'Nesprávny kód', 'invalid_code');
  await ref.update({ totp: { enabled: false } });
  await audit({ actor: user.uid, actorEmail: user.email, action: '2fa.disabled', ip });
  return json({ ok: true });
});
