import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { readAuthConfig } from "./config";
import { authCookiePrefix } from "./create-auth";

const cookieNames = [
  `__Secure-${authCookiePrefix}.session_token`,
  `${authCookiePrefix}.session_token`,
];

function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index > 0 && part.slice(0, index).trim() === name)
      return part.slice(index + 1).trim();
  }
  return undefined;
}

/**
 * Returns the Better Auth session token from a correctly signed session cookie, without a
 * database read. The cookie value is `token.signature`, where the signature is the base64
 * HMAC-SHA256 of the token with BETTER_AUTH_SECRET (Better Auth's signed-cookie format).
 *
 * This is only a fast path for API proxying: the backend still looks the token up in the
 * database on every request, so expired or revoked sessions are rejected there. Returns
 * null when there is no cookie or the signature does not match, so callers can fall back
 * to a full Better Auth session read.
 */
export function readSignedSessionToken(cookieHeader: string | null): string | null {
  let raw: string | undefined;
  for (const name of cookieNames) {
    raw = readCookie(cookieHeader, name);
    if (raw) break;
  }
  if (!raw) return null;
  let value: string;
  try {
    value = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const dot = value.lastIndexOf(".");
  if (dot < 1) return null;
  const token = value.slice(0, dot);
  const signature = value.slice(dot + 1);
  if (token.length < 32 || token.length > 256) return null;
  let secret: string;
  try {
    secret = readAuthConfig().secret;
  } catch {
    return null;
  }
  const expected = createHmac("sha256", secret).update(token).digest("base64");
  const given = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return null;
  return token;
}
