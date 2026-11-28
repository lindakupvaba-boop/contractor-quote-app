import { route, readUid, fileResponse, HttpError } from '@/lib/api';
import { getDocument, getUser } from '@/lib/repo';
import { buildUblInvoice } from '@/lib/ubl';

export const GET = route<{ id: string }>('user', async ({ req, user, params }) => {
  const uid = readUid(req, user);
  const [doc, owner] = await Promise.all([getDocument(uid, params.id), getUser(uid)]);
  if (!owner?.business) throw new HttpError(400, 'Chýbajú údaje o firme', 'profile_incomplete');
  if (doc.type !== 'invoice' || !doc.number) throw new HttpError(400, 'E-faktúru je možné vytvoriť len z vystavenej faktúry');
  const xml = buildUblInvoice(owner.business, doc);
  return fileResponse(xml, `efaktura-${doc.number.replace(/\//g, '-')}.xml`, 'application/xml; charset=utf-8');
});
