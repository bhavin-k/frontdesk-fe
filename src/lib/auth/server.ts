import "server-only";
import { NextResponse } from "next/server";
import { apiOrigin } from "@/lib/recruitment/http";
import { appOrigin } from "./config";

export const ACCESS_COOKIE = "frontdesk.access";
export const REFRESH_COOKIE = "frontdesk.refresh";
export const GOOGLE_COOKIE = "frontdesk.google";
export const REFRESH_SECONDS = 7 * 24 * 60 * 60;

export type Tokens = { access_token: string; refresh_token: string; expires_in: number };

export function backendAuth(path: string, method: string, body?: unknown, token?: string) {
  return fetch(new URL("/api/v1/auth/" + path, apiOrigin(process.env.RECRUITMENT_API_BASE_URL ?? "http://127.0.0.1:8000")), {
    method,
    headers: {
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
      ...(token ? { authorization: "Bearer " + token } : {}),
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
  setAuthCookie(response, ACCESS_COOKIE, tokens.access_token, tokens.expires_in);
  setAuthCookie(response, REFRESH_COOKIE, tokens.refresh_token, REFRESH_SECONDS);
}
