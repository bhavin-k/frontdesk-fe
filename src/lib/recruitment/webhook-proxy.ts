import { apiOrigin, readBody } from "./http";

/** Preserve the signed Composio bytes for verification by FastAPI. */
export async function forwardComposioWebhook(request: Request): Promise<Response> {
  const responseHeaders = { "Cache-Control": "no-store", "Content-Type": "application/json" };
  if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type") ?? ""))
    return Response.json({ error: { code: "INVALID_EVENT" } }, { status: 415, headers: responseHeaders });
  try {
    const base = apiOrigin(process.env.RECRUITMENT_API_BASE_URL ?? "");
    const headers = new Headers();
    for (const name of ["webhook-id", "webhook-timestamp", "webhook-signature", "content-type"]) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    const result = await fetch(new URL("/api/v1/webhooks/composio", base), {
      method: "POST", body: await readBody(request, 256 * 1024), headers,
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(15000),
    });
    return new Response(await readBody(result, 65536), { status: result.status, headers: responseHeaders });
  } catch (cause) {
    const oversized = cause instanceof RangeError;
    return Response.json({ error: { code: oversized ? "WEBHOOK_TOO_LARGE" : "API_UNAVAILABLE" } }, {
      status: oversized ? 413 : 502, headers: responseHeaders,
    });
  }
}
