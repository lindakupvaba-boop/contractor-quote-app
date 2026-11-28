import { z } from 'zod';
import { route, body, json, clientIp, HttpError } from '@/lib/api';
import { db } from '@/lib/firebase-admin';
import { rateLimit } from '@/lib/rate-limit';

const s = (n: number) => z.string().trim().max(n).optional();
const schema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().max(200),
  phone: s(40),
  message: s(2000),
  consent: z.literal(true),
  website: z.string().max(0).optional(), // honeypot – must stay empty
  utmSource: s(100), utmMedium: s(100), utmCampaign: s(150), referrer: s(300), landing: s(300),
});

export const POST = route('public', async ({ req }) => {
  const { consent: _c, website: _w, ...lead } = await body(req, schema);
  if (!(await rateLimit(`lead:${clientIp(req)}`, 5, 3600))) throw new HttpError(429, 'Príliš veľa odoslaní, skúste neskôr');
  await db().collection('leads').add({ ...lead, email: lead.email.toLowerCase(), status: 'new', createdAt: Date.now() });
  return json({ ok: true }, { status: 201 });
});
