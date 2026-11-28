import { z } from 'zod';
import { route, body, json, HttpError, readUid } from '@/lib/api';
import { documentInputSchema } from '@/lib/schemas';
import { copyDocument, deleteDraft, getDocument, getUser, issueDocument, setDocumentStatus, updateDocument } from '@/lib/repo';
import { audit } from '@/lib/audit';

type P = { id: string };

export const GET = route<P>('user', async ({ req, user, params }) => json(await getDocument(readUid(req, user), params.id)));

export const PUT = route<P>('client', async ({ req, user, params }) => {
  await updateDocument(user.uid, params.id, await body(req, documentInputSchema));
  return json({ ok: true });
});

export const DELETE = route<P>('client', async ({ user, params }) => {
  await deleteDraft(user.uid, params.id);
  return json({ ok: true });
});

const actionSchema = z.object({
  action: z.enum(['issue', 'paid', 'unpaid', 'cancel', 'duplicate', 'toInvoice']),
  paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const POST = route<P>('client', async ({ req, user, params }) => {
  const { action, paidAt } = await body(req, actionSchema);
  switch (action) {
    case 'issue': {
      const d = await getDocument(user.uid, params.id);
      if (d.type === 'invoice') {
        const u = await getUser(user.uid);
        const b = u?.business;
        if (!b?.name || !b.ico || !b.address.street || !b.address.city)
          throw new HttpError(400, 'Pred vystavením faktúry doplňte v Nastaveniach obchodné meno, adresu a IČO.', 'profile_incomplete');
      }
      const issued = await issueDocument(user.uid, params.id);
      await audit({ actor: user.uid, actorEmail: user.email, action: `${issued.type}.issued`, target: issued.number });
      return json({ ok: true, number: issued.number });
    }
    case 'paid':
      await setDocumentStatus(user.uid, params.id, 'paid', paidAt);
      return json({ ok: true });
    case 'unpaid':
      await setDocumentStatus(user.uid, params.id, 'issued');
      return json({ ok: true });
    case 'cancel': {
      await setDocumentStatus(user.uid, params.id, 'cancelled');
      const d = await getDocument(user.uid, params.id);
      await audit({ actor: user.uid, actorEmail: user.email, action: `${d.type}.cancelled`, target: d.number });
      return json({ ok: true });
    }
    case 'duplicate': {
      const d = await getDocument(user.uid, params.id);
      return json({ id: await copyDocument(user.uid, params.id, d.type) });
    }
    case 'toInvoice': {
      const d = await getDocument(user.uid, params.id);
      if (d.type !== 'quote') throw new HttpError(400, 'Faktúru je možné vytvoriť len z ponuky');
      return json({ id: await copyDocument(user.uid, params.id, 'invoice') });
    }
  }
});
