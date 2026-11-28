import { z } from 'zod';
import { route, body, json } from '@/lib/api';
import { expenseInputSchema } from '@/lib/schemas';
import { deleteExpense, updateExpense } from '@/lib/repo';

type P = { id: string };
const schema = expenseInputSchema.extend({ confirm: z.boolean().default(false) });

export const PUT = route<P>('client', async ({ req, user, params }) => {
  const { confirm, ...input } = await body(req, schema);
  await updateExpense(user.uid, params.id, input, confirm);
  return json({ ok: true });
});

export const DELETE = route<P>('client', async ({ user, params }) => {
  await deleteExpense(user.uid, params.id);
  return json({ ok: true });
});
