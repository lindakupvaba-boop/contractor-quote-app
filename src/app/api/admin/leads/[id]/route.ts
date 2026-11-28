import { z } from 'zod';
import { route, body, json, HttpError } from '@/lib/api';
import { db } from '@/lib/firebase-admin';

const schema = z.object({ status: z.enum(['new', 'contacted', 'converted', 'rejected']) });

export const POST = route<{ id: string }>('admin', async ({ req, params }) => {
  const { status } = await body(req, schema);
  if (!/^[\w-]{1,64}$/.test(params.id)) throw new HttpError(404, 'Nenájdené');
  await db().collection('leads').doc(params.id).update({ status });
  return json({ ok: true });
});
