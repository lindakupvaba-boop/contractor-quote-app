import { z } from 'zod';
import { route, body, json, HttpError } from '@/lib/api';
import { AiUnavailableError, draftQuote } from '@/lib/ai';
import { rateLimit } from '@/lib/rate-limit';
import { env } from '@/lib/env';
import { todayIso } from '@/lib/money';

const schema = z.object({ notes: z.string().trim().min(5, 'Napíšte aspoň pár slov').max(4000) });

export const POST = route('client', async ({ req, user }) => {
  const { notes } = await body(req, schema);
  if (!(await rateLimit(`ai:${user.uid}:${todayIso()}`, env.ai.dailyLimitPerUser, 86400)))
    throw new HttpError(429, 'Denný limit AI je vyčerpaný. Zajtra to pôjde znova.', 'ai_limit');
  try {
    return json(await draftQuote(notes, user.locale ?? 'sk'));
  } catch (err) {
    if (err instanceof AiUnavailableError) throw new HttpError(503, err.message, 'ai_unavailable');
    throw err;
  }
});

/** AI calls and bulk exports can take longer than the default serverless limit (relevant on Vercel). */
export const maxDuration = 60;
