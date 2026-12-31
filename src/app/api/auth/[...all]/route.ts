import { NextRequest, NextResponse } from "next/server";
import { appOrigin } from "@/lib/auth/config";
import { ACCESS_COOKIE, backendAuth, clientAddress, REFRESH_COOKIE, setAuthCookie, setTokens, type Tokens } from "@/lib/auth/server";
import { readBody } from "@/lib/recruitment/http";

type Context = { params: Promise<{ all: string[] }> };

const backendPaths: Record<string, string> = {
  login: "sessions",
  signup: "users",
  "email-code": "email-codes",
  "email-code/verify": "email-codes/verify",
  "forgot-password": "password-resets",
  "reset-password": "password-resets/confirm",
};

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

const BUSINESS_COOKIE = "recruitment-business";

// shortcut: the API has no revoke-by-refresh-token endpoint, so logout trades the refresh token for an access token first; use that endpoint once it exists.
async function accessFromRefresh(refresh?: string) {
  if (!refresh) return undefined;
  const result = await backendAuth("sessions/refresh", "POST", { token: refresh });
  return result.ok ? (await result.json() as Tokens).access_token : undefined;
}

function unavailable() {
  return json({ error: { code: "AUTH_UNAVAILABLE", message: "Sign-in is temporarily unavailable." } }, 503);
}

export async function POST(request: NextRequest, context: Context) {
  if (request.headers.get("origin") !== appOrigin()) return json({ error: { code: "ORIGIN_REJECTED" } }, 403);
  const path = (await context.params).all.join("/");
  const access = request.cookies.get(ACCESS_COOKIE)?.value;
  try {
    if (path === "logout") {
      const token = access ?? await accessFromRefresh(request.cookies.get(REFRESH_COOKIE)?.value);
      if (token) await backendAuth("sessions/current", "DELETE", undefined, token);
      const response = json({ signedOut: true });
      setAuthCookie(response, ACCESS_COOKIE, "", 0);
      setAuthCookie(response, REFRESH_COOKIE, "", 0);
      setAuthCookie(response, BUSINESS_COOKIE, "", 0);
      return response;
    }
    const backendPath = Object.hasOwn(backendPaths, path) ? backendPaths[path] : undefined;
    if (!backendPath) return json({ error: { code: "NOT_FOUND" } }, 404);
    const raw = await readBody(request, 8192);
    if (!raw) return json({ error: { code: "INVALID_BODY" } }, 400);
    const body: unknown = JSON.parse(new TextDecoder().decode(raw));
    const result = await backendAuth(backendPath, "POST", body, undefined, clientAddress(request.headers));
    if (result.status === 204) return json({ done: true });
    const data = await result.json();
    if (!result.ok || !data.access_token) return json(data, result.status);
    const response = json({ signedIn: true });
    setTokens(response, data);
    return response;
  } catch (error) {
    if (error instanceof RangeError || error instanceof SyntaxError) return json({ error: { code: "INVALID_BODY" } }, 400);
    return unavailable();
  }
}

export async function GET(_request: NextRequest, context: Context) {
  const path = (await context.params).all.join("/");
  if (path === "get-session") return json({ ready: true });
  return json({ error: { code: "NOT_FOUND" } }, 404);
}
