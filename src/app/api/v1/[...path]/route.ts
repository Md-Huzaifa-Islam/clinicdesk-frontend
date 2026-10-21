import type { NextRequest } from 'next/server';

/**
 * Same-origin proxy to the API (keeps the refresh cookie first-party). A route handler rather
 * than a rewrite because Next's rewrite proxy drops the client address: here the request
 * carries `x-forwarded-for` with the real socket IP (set by Next's server after
 * src/middleware.ts removed any client-supplied value), so the API's audit log and per-IP
 * rate limits see the actual client instead of this container.
 */
const API = process.env.API_INTERNAL_URL ?? 'http://localhost:4070';
const HOP_BY_HOP = ['host', 'connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'content-length'];

export const dynamic = 'force-dynamic';

async function proxy(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const target = `${API}/api/v1/${path.map(encodeURIComponent).join('/')}${req.nextUrl.search}`;
  const headers = new Headers(req.headers);
  HOP_BY_HOP.forEach((h) => headers.delete(h));
  const hasBody = !['GET', 'HEAD'].includes(req.method);
  let res: Response;
  try {
    res = await fetch(target, {
      method: req.method,
      headers,
      body: hasBody ? req.body : undefined,
      redirect: 'manual',
      cache: 'no-store',
      ...(hasBody ? { duplex: 'half' } : {}),
    } as RequestInit);
  } catch {
    return Response.json({ error: { code: 'UPSTREAM_UNAVAILABLE', message: 'The ClinicDesk API is not reachable' } }, { status: 502 });
  }
  const out = new Headers(res.headers);
  // fetch already decompressed the body.
  ['content-encoding', 'content-length', 'transfer-encoding', 'connection'].forEach((h) => out.delete(h));
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: out });
}

export { proxy as GET, proxy as POST, proxy as PUT, proxy as PATCH, proxy as DELETE };
