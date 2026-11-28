import { cookies } from 'next/headers';
import { z } from 'zod';
import { route, body, json } from '@/lib/api';
import { db } from '@/lib/firebase-admin';

const schema = z.object({ locale: z.enum(['sk', 'cs']).optional(), theme: z.enum(['light', 'dark']).optional() });

/** Works for visitors too (cookie only); for signed-in users the choice is stored in the profile. */
export const POST = route('public', async ({ req, user }) => {
  const prefs = await body(req, schema);
  const store = await cookies();
  if (prefs.locale) store.set('lang', prefs.locale, { path: '/', maxAge: 31536000, sameSite: 'lax' });
  if (prefs.theme) store.set('theme', prefs.theme, { path: '/', maxAge: 31536000, sameSite: 'lax' });
  if (user) await db().collection('users').doc(user.uid).set(prefs, { merge: true });
  return json({ ok: true });
});
