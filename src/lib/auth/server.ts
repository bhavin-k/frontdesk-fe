import "server-only";
import { NextResponse } from "next/server";
import { apiOrigin } from "@/lib/recruitment/http";
import { appOrigin } from "./config";

export const ACCESS_COOKIE = "frontdesk.access";
export const REFRESH_COOKIE = "frontdesk.refresh";
export const REFRESH_SECONDS = 7 * 24 * 60 * 60;
// The access cookie lapses first, so the proxy refreshes before the API rejects the token.
export const ACCESS_EARLY_SECONDS = 60;

export type Tokens = { access_token: string; refresh_token: string; expires_in: number };

/**
 * The browser address as seen by the nearest proxy: the last X-Forwarded-For entry.
 * Run the app behind one proxy that appends this header, or clients can choose their own value.
 */
export function clientAddress(headers: Headers) {
  return headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || undefined;
}

export function backendAuth(path: string, method: string, body?: unknown, token?: string, client?: string) {
  // The API trusts a stated client address only alongside the shared proxy secret.
  const secret = process.env.FRONTDESK_PROXY_SECRET;
  return fetch(new URL("/api/v1/auth/" + path, apiOrigin(process.env.RECRUITMENT_API_BASE_URL ?? "http://127.0.0.1:8000")), {
    method,
    headers: {
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
      ...(token ? { authorization: "Bearer " + token } : {}),
      ...(client && secret ? { "x-frontdesk-client-ip": client, "x-frontdesk-proxy-secret": secret } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
}

export function setAuthCookie(response: NextResponse, name: string, value: string, maxAge: number) {
  response.cookies.set(name, value, {
    path: "/", httpOnly: true, sameSite: "lax", secure: appOrigin().startsWith("https:"), maxAge,
  });
}

export function setTokens(response: NextResponse, tokens: Tokens) {
  setAuthCookie(response, ACCESS_COOKIE, tokens.access_token, Math.max(0, tokens.expires_in - ACCESS_EARLY_SECONDS));
  setAuthCookie(response, REFRESH_COOKIE, tokens.refresh_token, REFRESH_SECONDS);
}
