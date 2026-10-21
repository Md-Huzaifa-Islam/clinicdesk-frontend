import type { NextConfig } from 'next';

// The browser always talks to the web origin; src/app/api/v1/[...path]/route.ts proxies API
// calls to the backend (API_INTERNAL_URL, read at runtime), keeping the refresh cookie
// first-party (SameSite=Strict) and avoiding CORS in the browser.
// Pre-signed document URLs point straight at object storage (MinIO in dev).
const filesOrigin = process.env.FILES_ORIGIN ?? 'http://localhost:9055';

const csp = [
  "default-src 'self'",
  // Next.js injects inline bootstrap scripts; no third-party script origins are allowed.
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${filesOrigin}`,
  "font-src 'self' data:",
  `connect-src 'self' ${filesOrigin}`,
  `frame-src 'self' ${filesOrigin} https://*.daily.co`,
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: __dirname,
  poweredByHeader: false,
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
          // Camera/microphone only for the telehealth visit page.
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=()' },
          { key: 'Cache-Control', value: 'no-store' },
        ],
      },
    ];
  },
};

export default nextConfig;
