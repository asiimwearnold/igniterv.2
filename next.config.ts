import type { NextConfig } from "next";
import os from "node:os";

/**
 * LAN origins for phone testing (e.g. https://192.168.1.3:3001 from
 * `npm run dev:https`). Next.js 16 blocks cross-origin dev resources (the HMR
 * websocket and /_next dev assets) unless the origin host is listed in
 * `allowedDevOrigins`. The machine's LAN IPv4 changes with DHCP, so it is
 * detected when the config loads; extra hosts (e.g. an HTTPS tunnel) can be
 * added through ALLOWED_DEV_ORIGINS.
 */
function devOrigins(): string[] {
  const hosts = new Set<string>(["*.local"]);
  for (const group of Object.values(os.networkInterfaces())) {
    for (const net of group ?? []) {
      if (net.family === "IPv4" && !net.internal) hosts.add(net.address);
    }
  }
  for (const extra of (process.env.ALLOWED_DEV_ORIGINS ?? "").split(",")) {
    const host = extra.trim();
    if (host) hosts.add(host);
  }
  return [...hosts];
}

const nextConfig: NextConfig = {
  allowedDevOrigins: devOrigins(),
  experimental: {
    // Turbopack's dev filesystem cache (on by default since Next 16.1) can go
    // stale when `.next` is shared between `next build`/`next start` and
    // `next dev`, surfacing "Cell ... no longer exists" TurbopackInternalErrors
    // for routes that were renamed (e.g. /garage -> /account). Keep it off so
    // dev always rebuilds from source; cold starts stay reliable.
    turbopackFileSystemCacheForDev: false,
  },
  async redirects() {
    return [
      // "My Garage" was renamed "My Account" — keep old links / shortcuts alive.
      { source: "/garage", destination: "/account", permanent: true },
      { source: "/garage/:path*", destination: "/account/:path*", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        // Baseline security headers on every response. The CSP is production-
        // only so dev tooling (HMR websocket, eval) keeps working.
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(self), geolocation=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
          ...(process.env.NODE_ENV === "production"
            ? [
                {
                  key: "Content-Security-Policy",
                  value:
                    "default-src 'self'; " +
                    "img-src 'self' data: blob: https://images.unsplash.com; " +
                    "style-src 'self' 'unsafe-inline'; " +
                    "script-src 'self' 'unsafe-inline'; " +
                    "font-src 'self' data:; " +
                    "connect-src 'self'; " +
                    "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com; " +
                    "frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'",
                },
              ]
            : []),
        ],
      },
      {
        // Always revalidate the service worker so new deploys roll out fast.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
          { key: "Content-Type", value: "text/javascript; charset=utf-8" },
        ],
      },
      {
        source: "/manifest.webmanifest",
        headers: [{ key: "Cache-Control", value: "public, max-age=3600" }],
      },
      {
        source: "/icons/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        source: "/screenshots/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },
  images: {
    // Equipment illustrations are trusted, locally authored SVGs.
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
    // Serve modern formats and cache optimized variants for 7 days so the
    // image optimizer runs once per size instead of per request.
    formats: ["image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 7,
  },
};

export default nextConfig;
