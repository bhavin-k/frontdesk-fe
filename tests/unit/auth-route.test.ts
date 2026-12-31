import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

const origin = "http://127.0.0.1:3100";

async function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  const { POST } = await import("@/app/api/auth/[...all]/route");
  const request = new NextRequest(origin + "/api/auth/" + path, {
    method: "POST",
    headers: { origin, "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  return POST(request, { params: Promise.resolve({ all: path.split("/") }) });
}

describe("auth bridge", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("forwards the nearest proxy's client address with the shared secret", async () => {
    vi.stubEnv("APP_BASE_URL", origin);
    vi.stubEnv("FRONTDESK_PROXY_SECRET", "fixture-secret");
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ accepted: true }, { status: 202 }));
    vi.stubGlobal("fetch", fetcher);
    const response = await post("forgot-password", { email: "a@example.com" }, { "x-forwarded-for": "198.51.100.1, 203.0.113.9" });
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ accepted: true });
    const [url, init] = fetcher.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/v1\/auth\/password-resets$/);
    expect(init?.headers).toMatchObject({ "x-frontdesk-client-ip": "203.0.113.9", "x-frontdesk-proxy-secret": "fixture-secret" });
  });

  it("omits the client address without a configured secret", async () => {
    vi.stubEnv("APP_BASE_URL", origin);
    vi.stubEnv("FRONTDESK_PROXY_SECRET", "");
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ email: "a@example.com" }, { status: 202 }));
    vi.stubGlobal("fetch", fetcher);
    const response = await post("signup", { email: "a@example.com", password: "password1", name: "A" }, { "x-forwarded-for": "203.0.113.9" });
    expect(await response.json()).toEqual({ email: "a@example.com" });
    expect(fetcher.mock.calls[0][1]?.headers).not.toHaveProperty("x-frontdesk-client-ip");
  });

  it("signs in after a verified code and expires the access cookie early", async () => {
    vi.stubEnv("APP_BASE_URL", origin);
    vi.stubGlobal("fetch", vi.fn<typeof fetch>(async () =>
      Response.json({ access_token: "access", refresh_token: "refresh", token_type: "bearer", expires_in: 900 })));
    const response = await post("email-code/verify", { email: "a@example.com", code: "123456" });
    expect(await response.json()).toEqual({ signedIn: true });
    expect(response.headers.get("set-cookie")).toMatch(/frontdesk\.access=access;[^;]*;[^;]*; Max-Age=840;/);
  });

  it("revokes the session with the refresh token when the access cookie has lapsed", async () => {
    vi.stubEnv("APP_BASE_URL", origin);
    const fetcher = vi.fn<typeof fetch>(async (url) => String(url).endsWith("/sessions/refresh")
      ? Response.json({ access_token: "fresh-access", refresh_token: "next", token_type: "bearer", expires_in: 900 })
      : new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetcher);
    const response = await post("logout", {}, { cookie: "frontdesk.refresh=" + "r".repeat(43) + "; recruitment-business=tenant" });
    expect(await response.json()).toEqual({ signedOut: true });
    const [[refreshUrl, refreshInit], [logoutUrl, logoutInit]] = fetcher.mock.calls;
    expect(String(refreshUrl)).toMatch(/\/auth\/sessions\/refresh$/);
    expect(JSON.parse(String(refreshInit?.body))).toEqual({ token: "r".repeat(43) });
    expect(String(logoutUrl)).toMatch(/\/auth\/sessions\/current$/);
    expect(logoutInit).toMatchObject({ method: "DELETE", headers: { authorization: "Bearer fresh-access" } });
    const cookies = response.headers.getSetCookie().join("\n");
    expect(cookies).toMatch(/frontdesk\.refresh=;/);
    expect(cookies).toMatch(/recruitment-business=;/);
  });

  it("rejects unknown auth paths", async () => {
    vi.stubEnv("APP_BASE_URL", origin);
    expect((await post("constructor", {})).status).toBe(404);
  });
});
