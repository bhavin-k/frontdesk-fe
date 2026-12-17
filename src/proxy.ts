import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, backendAuth, REFRESH_COOKIE, setTokens, type Tokens } from "@/lib/auth/server";

export async function proxy(request: NextRequest) {
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  let tokens: Tokens | undefined;
  if (refresh && !request.cookies.has(ACCESS_COOKIE)) {
    try {
      const result = await backendAuth("sessions/refresh", "POST", { token: refresh });
      if (result.ok) {
        const refreshed = await result.json() as Tokens;
        tokens = refreshed;
        request.cookies.set(ACCESS_COOKIE, refreshed.access_token);
      }
    } catch {
      return NextResponse.json({ error: { code: "AUTH_UNAVAILABLE" } }, { status: 503 });
    }
  }
  const headers = new Headers(request.headers);
  headers.set("x-frontdesk-initial-view",
    request.nextUrl.pathname === "/dashboard/candidates" ? "candidates" : "standard");
  const response = NextResponse.next({ request: { headers } });
  if (tokens) setTokens(response, tokens);
  return response;
}

export const config = { matcher: ["/dashboard/:path*", "/api/recruitment/:path*", "/api/me"] };
