import { route, body, json } from '@/lib/api';
import { expenseInputSchema } from '@/lib/schemas';
import { newExpenseId, saveExpense } from '@/lib/repo';

export const POST = route('client', async ({ req, user }) => {
  const input = await body(req, expenseInputSchema);
  const id = newExpenseId(user.uid);
  await saveExpense(user.uid, id, { ...input, source: 'manual', status: 'confirmed' }, true);
  return json({ id }, { status: 201 });
});
