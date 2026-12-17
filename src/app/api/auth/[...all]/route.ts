import { NextRequest, NextResponse } from "next/server";
import { appOrigin } from "@/lib/auth/config";
import { ACCESS_COOKIE, backendAuth, GOOGLE_COOKIE, REFRESH_COOKIE, setAuthCookie, setTokens } from "@/lib/auth/server";
import { readBody } from "@/lib/recruitment/http";

type Context = { params: Promise<{ all: string[] }> };

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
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
      if (access) await backendAuth("sessions/current", "DELETE", undefined, access);
      const response = json({ signedOut: true });
      setAuthCookie(response, ACCESS_COOKIE, "", 0);
      setAuthCookie(response, REFRESH_COOKIE, "", 0);
      return response;
    }
    if (path === "google" || path === "google/link") {
      const result = await backendAuth(path, "POST", {}, access);
      const data = await result.json();
      if (!result.ok) return json(data, result.status);
      const response = json({ url: data.url });
      setAuthCookie(response, GOOGLE_COOKIE, data.state, 600);
      return response;
    }
    if (path !== "login" && path !== "signup") return json({ error: { code: "NOT_FOUND" } }, 404);
    const raw = await readBody(request, 8192);
    if (!raw) return json({ error: { code: "INVALID_BODY" } }, 400);
    const body: unknown = JSON.parse(new TextDecoder().decode(raw));
    const result = await backendAuth(path === "login" ? "sessions" : "users", "POST", body);
    const data = await result.json();
    if (!result.ok) return json(data, result.status);
    const response = json({ signedIn: true });
    setTokens(response, data);
    return response;
  } catch (error) {
    if (error instanceof RangeError || error instanceof SyntaxError) return json({ error: { code: "INVALID_BODY" } }, 400);
    return unavailable();
  }
}

export async function GET(request: NextRequest, context: Context) {
  const path = (await context.params).all.join("/");
  if (path === "get-session") return json({ ready: true });
  if (path !== "callback/google") return json({ error: { code: "NOT_FOUND" } }, 404);
  const failure = (code: string) => {
    const location = new URL("/login", appOrigin());
    location.searchParams.set("error", code);
    const response = NextResponse.redirect(location);
    setAuthCookie(response, GOOGLE_COOKIE, "", 0);
    return response;
  };
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const expected = request.cookies.get(GOOGLE_COOKIE)?.value;
  if (!code || !state || !expected || state !== expected) return failure("access_denied");
  try {
    const result = await backendAuth("google/callback", "POST", {
      code, state, expected_state: expected,
    }, request.cookies.get(ACCESS_COOKIE)?.value);
    const data = await result.json();
    if (!result.ok) return failure(data.error?.code === "GOOGLE_LINK_REQUIRED" ? "account_not_linked" : "google_failed");
    const response = NextResponse.redirect(new URL("/dashboard", appOrigin()));
    setAuthCookie(response, GOOGLE_COOKIE, "", 0);
    setTokens(response, data);
    return response;
  } catch {
    return failure("google_failed");
  }
}
