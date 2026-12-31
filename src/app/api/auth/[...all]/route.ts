import { NextRequest, NextResponse } from "next/server";
import { appOrigin } from "@/lib/auth/config";
import { ACCESS_COOKIE, backendAuth, REFRESH_COOKIE, setAuthCookie, setTokens } from "@/lib/auth/server";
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

export async function GET(_request: NextRequest, context: Context) {
  const path = (await context.params).all.join("/");
  if (path === "get-session") return json({ ready: true });
  return json({ error: { code: "NOT_FOUND" } }, 404);
}
