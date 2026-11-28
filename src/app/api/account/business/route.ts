import { route, body, json } from '@/lib/api';
import { db } from '@/lib/firebase-admin';
import { businessSchema } from '@/lib/schemas';

export const PUT = route('client', async ({ req, user }) => {
  const business = await body(req, businessSchema);
  await db().collection('users').doc(user.uid).update({ business, name: business.name });
  return json({ ok: true });
});
