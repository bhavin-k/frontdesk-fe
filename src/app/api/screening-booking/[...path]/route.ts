import { apiOrigin, readBody } from "@/lib/recruitment/http";

const tokenPattern = /^[a-f0-9]{32}\.\d{1,12}\.[a-f0-9]{64}$/;
const noStore = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
const actions = new Set(["withdraw", "withdraw-consent", "consent"]);

function error(message: string, status: number) {
  return Response.json({ error: { message } }, { status, headers: noStore });
}

async function handle(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const [token, action] = path;
  if (!tokenPattern.test(token) || path.length > 2 || (action && !actions.has(action))) {
    return error("This booking link is invalid.", 404);
  }
  if (request.method === "POST" && request.headers.get("origin") !==
    new URL(process.env.APP_BASE_URL ?? "http://localhost:3100").origin) {
    return error("Reload the booking page and try again.", 403);
  }
  const base = process.env.RECRUITMENT_API_BASE_URL;
  if (!base) return error("Booking is temporarily unavailable.", 503);
  try {
    const response = await fetch(new URL("/api/v1/screening-bookings/" + path.join("/"), apiOrigin(base)), {
      method: request.method,
      body: request.method === "POST" ? await readBody(request, 8192) : undefined,
      headers: { "Content-Type": "application/json" },
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000),
    });
    return Response.json(await response.json(), { status: response.status, headers: noStore });
  } catch (cause) {
    return error(cause instanceof RangeError ? "The booking form is too large." :
      "Booking is temporarily unavailable.", cause instanceof RangeError ? 413 : 503);
  }
}

export const GET = handle;
export const POST = handle;
