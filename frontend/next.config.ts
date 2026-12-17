import type { NextConfig } from "next";

/**
 * Where the API really runs (e.g. the AWS URL). When set, the site proxies
 * /api/* and the two Google sign-in routes to it, so the browser only ever
 * talks to the site's own domain. That keeps the Google sign-in cookie
 * first-party, which it must be when site and API have no shared domain
 * (e.g. *.vercel.app + *.on.aws). Then set NEXT_PUBLIC_BACKEND_URL to the
 * site's own URL. Unset in local development: the browser calls :3001 directly.
 */
const backendOrigin = process.env.BACKEND_ORIGIN?.replace(/\/+$/, "");

const nextConfig: NextConfig = {
  // Let the dev server be opened from other devices on the local network
  // (e.g. http://192.168.1.5:3000). Without this, Next blocks dev assets and
  // HMR for non-localhost origins and pages never hydrate.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  turbopack: {
    root: __dirname,
  },
  async rewrites() {
    if (!backendOrigin) return [];
    return [
      { source: "/api/:path*", destination: `${backendOrigin}/api/:path*` },
      { source: "/auth/google", destination: `${backendOrigin}/auth/google` },
      { source: "/auth/signin", destination: `${backendOrigin}/auth/signin` },
    ];
  },
};

export default nextConfig;
