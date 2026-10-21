import { NextResponse, type NextRequest } from 'next/server';

/**
 * Drops any client-supplied X-Forwarded-For before the API proxy runs, so Next's server
 * replaces it with the real socket address and nobody can spoof their IP into the audit log
 * or around the login rate limit. Set TRUST_UPSTREAM_PROXY=true only behind a load balancer
 * that overwrites the header itself.
 */
export function middleware(req: NextRequest) {
  if (process.env.TRUST_UPSTREAM_PROXY === 'true') return NextResponse.next();
  const headers = new Headers(req.headers);
  headers.delete('x-forwarded-for');
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: '/api/v1/:path*' };
