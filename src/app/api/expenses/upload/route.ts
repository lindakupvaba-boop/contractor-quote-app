import { route, json, HttpError } from '@/lib/api';
import { bucket } from '@/lib/firebase-admin';
import { detectFileType, MAX_UPLOAD_BYTES, safeFileName } from '@/lib/files';
import { getExpense, newExpenseId, saveExpense } from '@/lib/repo';
import { parseUbl } from '@/lib/ubl-import';
import { AiUnavailableError, extractReceipt } from '@/lib/ai';
import { rateLimit } from '@/lib/rate-limit';
import { env } from '@/lib/env';
import { todayIso } from '@/lib/money';
import type { Expense } from '@/lib/types';

export const POST = route('client', async ({ req, user }) => {
  if (!(await rateLimit(`upload:${user.uid}`, 120, 3600))) throw new HttpError(429, 'Príliš veľa nahrávaní, skúste neskôr', 'too_many');
  const length = Number(req.headers.get('content-length') ?? 0);
  if (length > MAX_UPLOAD_BYTES + 64 * 1024) throw new HttpError(413, 'Súbor je väčší ako 10 MB');

  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) throw new HttpError(400, 'Chýba súbor');
  if (file.size > MAX_UPLOAD_BYTES) throw new HttpError(413, 'Súbor je väčší ako 10 MB');
  const buf = new Uint8Array(await file.arrayBuffer());
  const type = detectFileType(buf);
  if (!type) throw new HttpError(415, 'Nepodporovaný formát. Nahrajte JPG, PNG, WEBP, PDF alebo XML.');

  const id = newExpenseId(user.uid);
  const name = safeFileName(file.name, type.ext);
  const path = `users/${user.uid}/expenses/${id}/${name}`;
  await (await bucket()).file(path).save(Buffer.from(buf), {
    contentType: type.mime,
    resumable: false,
    metadata: { cacheControl: 'private, max-age=0', metadata: { uploadedBy: user.uid, originalName: file.name.slice(0, 200) } },
  });

  const base: Partial<Omit<Expense, 'id'>> = {
    status: 'review',
    supplierName: '',
    issueDate: todayIso(),
    total: 0,
    currency: 'EUR',
    category: 'other',
    file: { path, name, mime: type.mime, size: buf.byteLength },
  };
  let notice: string | undefined;

  if (type.kind === 'xml') {
    try {
      const inv = parseUbl(new TextDecoder().decode(buf));
      Object.assign(base, {
        source: 'xml',
        supplierName: inv.supplierName,
        supplierIco: inv.supplierIco,
        supplierDic: inv.supplierDic,
        documentNumber: inv.number,
        issueDate: /^\d{4}-\d{2}-\d{2}$/.test(inv.issueDate) ? inv.issueDate : todayIso(),
        total: inv.total,
        vatAmount: inv.vatAmount || undefined,
        currency: inv.currency,
        description: inv.lines.map((l) => l.description).filter(Boolean).join(', ').slice(0, 300) || undefined,
        paymentMethod: 'transfer',
        aiConfidence: 'high',
      });
    } catch (err) {
      await (await bucket()).file(path).delete({ ignoreNotFound: true });
      throw new HttpError(422, (err as Error).message || 'XML sa nepodarilo načítať');
    }
  } else if (type.kind === 'image') {
    base.source = 'photo';
    const allowed = await rateLimit(`ai:${user.uid}:${todayIso()}`, env.ai.dailyLimitPerUser, 86400);
    if (!allowed) notice = 'Denný limit AI je vyčerpaný – doplňte údaje ručne.';
    else {
      try {
        const r = await extractReceipt(`data:${type.mime};base64,${Buffer.from(buf).toString('base64')}`);
        Object.assign(base, {
          supplierName: r.supplierName,
          supplierIco: r.supplierIco,
          supplierDic: r.supplierDic,
          documentNumber: r.documentNumber,
          ekasaId: r.ekasaId,
          issueDate: r.issueDate ?? todayIso(),
          total: r.total,
          vatAmount: r.vatAmount,
          currency: r.currency,
          category: r.category,
          description: r.description,
          paymentMethod: r.paymentMethod,
          aiConfidence: r.confidence,
        });
      } catch (err) {
        notice = err instanceof AiUnavailableError ? err.message : 'AI doklad neprečítala – doplňte údaje ručne.';
      }
    }
  } else {
    base.source = 'pdf';
  }

  await saveExpense(user.uid, id, base, true);
  return json({ expense: await getExpense(user.uid, id), notice }, { status: 201 });
});

/** AI calls and bulk exports can take longer than the default serverless limit (relevant on Vercel). */
export const maxDuration = 60;
