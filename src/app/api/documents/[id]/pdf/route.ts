import { route, readUid, fileResponse, HttpError } from '@/lib/api';
import { getDocument, getUser } from '@/lib/repo';
import { renderDocumentPdf } from '@/lib/pdf';
import { getLocale } from '@/i18n';

export const GET = route<{ id: string }>('user', async ({ req, user, params }) => {
  const uid = readUid(req, user);
  const [doc, owner] = await Promise.all([getDocument(uid, params.id), getUser(uid)]);
  if (!owner?.business) throw new HttpError(400, 'Chýbajú údaje o firme', 'profile_incomplete');
  const locale = await getLocale(owner.locale);
  const pdf = await renderDocumentPdf(owner.business, doc, locale);
  const name = `${doc.type === 'invoice' ? 'faktura' : 'cenova-ponuka'}-${(doc.number || 'koncept').replace(/\//g, '-')}.pdf`;
  return fileResponse(pdf, name, 'application/pdf', req.nextUrl.searchParams.get('inline') === '1');
});
