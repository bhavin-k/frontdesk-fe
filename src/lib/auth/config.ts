export function appOrigin(env: NodeJS.ProcessEnv = process.env): string {
  const base = new URL(env.APP_BASE_URL ?? "http://localhost:3100");
  if (!["http:", "https:"].includes(base.protocol) || base.username || base.password ||
      base.pathname !== "/" || base.search || base.hash) throw new Error("Invalid APP_BASE_URL");
  const local = env.FRONTDESK_LOCAL_DOCKER === "true" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname);
  if (env.NODE_ENV === "production" && base.protocol !== "https:" && !local)
    throw new Error("APP_BASE_URL must use HTTPS in production.");
  return base.origin;
}

export function readGoogleAuthConfig(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.FRONTDESK_GOOGLE_SIGN_IN === "true";
}
