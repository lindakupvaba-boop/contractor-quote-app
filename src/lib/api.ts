import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { ZodError, type ZodType } from 'zod';
import { getSession, type SessionUser } from './session';
import { isConfigured } from './env';

export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

export const json = (data: unknown, init?: ResponseInit) => NextResponse.json(data, init);

export function clientIp(req: NextRequest): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
}

/** CSRF protection for state-changing requests: the request must come from our own origin. */
function assertSameOrigin(req: NextRequest) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return;
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') throw new HttpError(403, 'Cross-site request blocked', 'csrf');
  const origin = req.headers.get('origin');
  if (origin) {
    const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
    let originHost = '';
    try {
      originHost = new URL(origin).host;
    } catch {
      /* invalid */
    }
    if (!host || originHost !== host) throw new HttpError(403, 'Cross-origin request blocked', 'csrf');
  } else if (!site) {
    throw new HttpError(403, 'Missing origin', 'csrf');
  }
}

type Access = 'public' | 'user' | 'client' | 'admin';
type Ctx<P> = { req: NextRequest; params: P; user: SessionUser };
type PublicCtx<P> = { req: NextRequest; params: P; user: SessionUser | null };

export function route<P = Record<string, string>>(
  access: 'public',
  handler: (ctx: PublicCtx<P>) => Promise<Response>,
): (req: NextRequest, ctx: { params: Promise<P> }) => Promise<Response>;
export function route<P = Record<string, string>>(
  access: Exclude<Access, 'public'>,
  handler: (ctx: Ctx<P>) => Promise<Response>,
): (req: NextRequest, ctx: { params: Promise<P> }) => Promise<Response>;
export function route<P>(access: Access, handler: (ctx: Ctx<P>) => Promise<Response>) {
  return async (req: NextRequest, ctx: { params: Promise<P> }) => {
    try {
      if (!isConfigured()) throw new HttpError(503, 'Aplikácia ešte nie je nakonfigurovaná.', 'not_configured');
      assertSameOrigin(req);
      const user = await getSession();
      if (access !== 'public') {
        if (!user) throw new HttpError(401, 'Neprihlásený používateľ', 'unauthenticated');
        if (access === 'admin' && !user.isAdmin) throw new HttpError(403, 'Prístup zamietnutý', 'forbidden');
        if (access === 'client' && user.isAdmin) throw new HttpError(403, 'Táto akcia je určená klientom', 'forbidden');
      }
      const params = (ctx?.params ? await ctx.params : {}) as P;
      return await handler({ req, params, user: user as SessionUser });
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message, code: err.code }, { status: err.status });
      if (err instanceof ZodError) {
        return json({ error: 'Neplatné údaje', code: 'validation', issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) }, { status: 400 });
      }
      console.error(err);
      return json({ error: 'Nastala neočakávaná chyba', code: 'internal' }, { status: 500 });
    }
  };
}

export async function body<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  let data: unknown;
  try {
    data = await req.json();
  } catch {
    throw new HttpError(400, 'Neplatný JSON', 'bad_json');
  }
  return schema.parse(data);
}

/** For read-only GET endpoints: the admin may read a client's data via ?uid=…, a client only their own. */
export function readUid(req: NextRequest, user: SessionUser): string {
  const requested = req.nextUrl.searchParams.get('uid');
  if (requested && requested !== user.uid) {
    if (!user.isAdmin) throw new HttpError(403, 'Prístup zamietnutý', 'forbidden');
    if (!/^[\w-]{1,128}$/.test(requested)) throw new HttpError(400, 'Neplatný používateľ');
    return requested;
  }
  return user.uid;
}

export function fileResponse(data: Uint8Array | string, filename: string, contentType: string, inline = false) {
  const safe = filename.replace(/[^\w.\-]/g, '_');
  return new Response(typeof data === 'string' ? data : Buffer.from(data), {
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${safe}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
