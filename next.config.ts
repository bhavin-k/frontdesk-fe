import type { NextConfig } from "next";

const signInPages = [
  "/", "/login", "/signup", "/accept-invite", "/forgot-password", "/reset-password",
  "/verify-email", "/dashboard/:path*",
];

const config: NextConfig = {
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
