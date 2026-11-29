import { route, readUid, fileResponse, HttpError } from '@/lib/api';
import { bucket } from '@/lib/firebase-admin';
import { getExpense } from '@/lib/repo';

export const GET = route<{ id: string }>('user', async ({ req, user, params }) => {
  const uid = readUid(req, user);
  const e = await getExpense(uid, params.id);
  if (!e.file?.path || !e.file.path.startsWith(`users/${uid}/`)) throw new HttpError(404, 'Súbor neexistuje');
  const [data] = await (await bucket()).file(e.file.path).download();
  const inline = req.nextUrl.searchParams.get('inline') === '1' && e.file.mime.startsWith('image/');
  return fileResponse(new Uint8Array(data), e.file.name, e.file.mime, inline);
});
