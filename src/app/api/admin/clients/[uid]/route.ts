import { z } from 'zod';
import { route, body, json, HttpError, clientIp } from '@/lib/api';
import { adminAuth, db } from '@/lib/firebase-admin';
import { sendPasswordResetEmail } from '@/lib/firebase-rest';
import { audit } from '@/lib/audit';
import { getUser } from '@/lib/repo';

const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('status'), status: z.enum(['active', 'disabled']) }),
  z.object({ action: z.literal('notes'), notes: z.string().max(5000) }),
  z.object({ action: z.literal('resendInvite') }),
  z.object({ action: z.literal('reset2fa') }),
]);

export const POST = route<{ uid: string }>('admin', async ({ req, user, params }) => {
  const input = await body(req, schema);
  const client = await getUser(params.uid);
  if (!client || client.role !== 'client') throw new HttpError(404, 'Klient neexistuje');
  const ref = db().collection('users').doc(params.uid);
  const ip = clientIp(req);

  switch (input.action) {
    case 'status':
      await adminAuth().updateUser(params.uid, { disabled: input.status === 'disabled' });
      if (input.status === 'disabled') await adminAuth().revokeRefreshTokens(params.uid);
      await ref.update({ status: input.status });
      await audit({ actor: user.uid, actorEmail: user.email, action: `client.${input.status}`, target: client.email, ip });
      break;
    case 'notes':
      await ref.update({ notes: input.notes });
      break;
    case 'resendInvite': {
      const r = await sendPasswordResetEmail(client.email, client.locale ?? 'sk');
      await audit({ actor: user.uid, actorEmail: user.email, action: 'client.invite_resent', target: client.email, ip });
      if (!r.ok) throw new HttpError(502, 'E-mail sa nepodarilo odoslať');
      break;
    }
    case 'reset2fa':
      await ref.update({ totp: { enabled: false } });
      await adminAuth().revokeRefreshTokens(params.uid);
      await audit({ actor: user.uid, actorEmail: user.email, action: 'client.2fa_reset', target: client.email, ip });
      break;
  }
  return json({ ok: true });
});
