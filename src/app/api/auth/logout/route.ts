import { cookies } from 'next/headers';
import { route, json } from '@/lib/api';
import { SESSION_COOKIE, PENDING_2FA_COOKIE } from '@/lib/session';
import { audit } from '@/lib/audit';

export const POST = route('public', async ({ user }) => {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  store.delete(PENDING_2FA_COOKIE);
  if (user) await audit({ actor: user.uid, actorEmail: user.email, action: 'logout' });
  return json({ redirect: '/login' });
});
