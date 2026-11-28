import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { route, body, json, HttpError, clientIp } from '@/lib/api';
import { adminAuth, db } from '@/lib/firebase-admin';
import { sendPasswordResetEmail } from '@/lib/firebase-rest';
import { audit } from '@/lib/audit';
import { env } from '@/lib/env';
import type { UserDoc } from '@/lib/types';

const schema = z.object({
  name: z.string().trim().min(2).max(200),
  email: z.email().max(200).transform((e) => e.toLowerCase().trim()),
  locale: z.enum(['sk', 'cs']).default('sk'),
});

export const POST = route('admin', async ({ req, user }) => {
  const { name, email, locale } = await body(req, schema);
  if (env.adminEmails.includes(email)) throw new HttpError(400, 'Tento e-mail patrí administrátorovi');
  const existing = await adminAuth().getUserByEmail(email).catch(() => null);
  if (existing) throw new HttpError(409, 'Používateľ s týmto e-mailom už existuje');

  // Random throw-away password; the client sets their own through the invitation (password reset) e-mail.
  const created = await adminAuth().createUser({ email, displayName: name, password: randomBytes(24).toString('base64url'), emailVerified: false });
  const doc: UserDoc = { email, name, role: 'client', status: 'active', locale, theme: 'light', createdAt: Date.now(), stats: { documents: 0, invoices: 0, expenses: 0 } };
  await db().collection('users').doc(created.uid).set(doc);
  const sent = await sendPasswordResetEmail(email, locale);
  await audit({ actor: user.uid, actorEmail: user.email, action: 'client.created', target: email, ip: clientIp(req), meta: { inviteSent: sent.ok } });
  return json({ uid: created.uid, inviteSent: sent.ok }, { status: 201 });
});
