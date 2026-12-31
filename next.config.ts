import type { NextConfig } from "next";

const signInPages = [
  "/", "/login", "/signup", "/accept-invite", "/forgot-password", "/reset-password",
  "/verify-email", "/dashboard/:path*",
];

const development = process.env.NODE_ENV === "development";
// Next.js and next-themes inject inline scripts, so without nonces script-src needs 'unsafe-inline';
// dev also needs 'unsafe-eval' and the HMR websocket.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${development ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "media-src 'self' blob: data:",
  "font-src 'self' data:",
  `connect-src 'self'${development ? " ws: wss:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const config: NextConfig = {
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // TLS ends at the proxy in front of Next.js; decide per request because APP_BASE_URL is not set at image build time.
        source: "/:path*",
        has: [{ type: "header", key: "x-forwarded-proto", value: "https" }],
        headers: [{ key: "Strict-Transport-Security", value: "max-age=31536000" }],
      },
    ];
  },
  distDir: process.env.NEXT_BUILD_DIR ?? ".next",
  output: process.env.NEXT_DOCKER_BUILD === "1" ? "standalone" : undefined,
  poweredByHeader: false,
  devIndicators: { position: "bottom-right" },
  allowedDevOrigins: process.env.APP_BASE_URL
    ? [new URL(process.env.APP_BASE_URL).hostname]
    : [],
  async redirects() {
    if (process.env.NODE_ENV === "production") return [];
    const canonical = new URL(process.env.APP_BASE_URL ?? "http://localhost:3100");
    if (canonical.protocol !== "http:" || !["localhost", "127.0.0.1"].includes(canonical.hostname)) {
      return [];
    }
    const alternate = new URL(canonical);
    alternate.hostname = canonical.hostname === "localhost" ? "127.0.0.1" : "localhost";
    const hostPattern = alternate.host.replaceAll(".", "\\.");
    return signInPages.map((source) => ({
      source,
      has: [{ type: "header" as const, key: "host", value: hostPattern }],
      destination: canonical.origin + source,
      permanent: false,
    }));
  },
  logging: {
    incomingRequests: {
      ignore: [
        /\/api\/recruitment\/oauth\//,
        /\/api\/auth\//,
        /\/reset-password/,
        /\/search\?/,
      ],
    },
  },
  turbopack: { root: import.meta.dirname },
  experimental: {
    agentUpgrade: "security",
    // A warm Turbopack cache can send a restart update on every browser reconnect.
    turbopackFileSystemCacheForDev: false,
  },
};

export default config;
