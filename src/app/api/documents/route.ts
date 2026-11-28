import { route, body, json } from '@/lib/api';
import { documentInputSchema } from '@/lib/schemas';
import { createDocument } from '@/lib/repo';

export const POST = route('client', async ({ req, user }) => {
  const input = await body(req, documentInputSchema);
  const id = await createDocument(user.uid, input);
  return json({ id }, { status: 201 });
});
