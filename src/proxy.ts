import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, backendAuth, REFRESH_COOKIE, setTokens, type Tokens } from "@/lib/auth/server";

// Page navigations get a readable page instead of the JSON that API callers expect.
const unavailablePage = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Frontdesk is temporarily unavailable</title></head>
<body><main role="alert"><h1>Sign-in is temporarily unavailable.</h1><p>Frontdesk could not reach the sign-in service.</p><p><a href="">Try again</a></p></main></body></html>`;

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
      if (request.nextUrl.pathname.startsWith("/api/"))
        return NextResponse.json({ error: { code: "AUTH_UNAVAILABLE" } }, { status: 503 });
      return new NextResponse(unavailablePage, {
        status: 503,
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Retry-After": "10" },
      });
    }
  }
  const response = NextResponse.next({ request: { headers: request.headers } });
  if (tokens) setTokens(response, tokens);
  return response;
}

export const config = { matcher: ["/dashboard/:path*", "/api/recruitment/:path*", "/api/me"] };
