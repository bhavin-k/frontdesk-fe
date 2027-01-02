import { apiOrigin, readBody } from "./http";

const uuid =
  "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";
const tenant = `/tenants/${uuid}`;
const voiceProvider = "(?:sarvam|openai|cartesia)";
const rules = [
  ["GET", "/me"],
  ["POST", "/tenants"],
  ["POST", `/member-invites/${uuid}/accept`],
  ["GET", tenant],
  ["POST", `${tenant}/phase2/batches`],
  ["GET", `${tenant}/phase2/batches`],
  ["GET", `${tenant}/phase2/email-intake`],
  ["POST", `${tenant}/phase2/email-intake/${uuid}/reprocess`],
  ["POST", `${tenant}/phase2/email-intake/clear`],
  ["GET", `${tenant}/phase2/batches/${uuid}`],
  ["POST", `${tenant}/phase2/batches/${uuid}/files/${uuid}`],
  ["GET", `${tenant}/phase2/files/${uuid}`],
  ["GET", `${tenant}/phase2/files/${uuid}/pages/(?:[1-9]|[12][0-9]|30)`],
  ["POST", `${tenant}/phase2/files/${uuid}/retry`],
  ["PATCH", `${tenant}/phase2/files/${uuid}/identity`],
  ["GET", `${tenant}/phase2/summary`],
  ["GET", `${tenant}/phase2/jds`],
  ["POST", `${tenant}/phase2/jds`],
  ["GET", `${tenant}/phase2/cvs`],
  ["GET", `${tenant}/phase2/cvs/${uuid}`],
  ["PATCH", `${tenant}/phase2/cvs/${uuid}/details`],
  ["POST", `${tenant}/phase2/cvs/${uuid}/rematch`],
  ["GET", `${tenant}/phase2/archive/(?:cv|jd)/${uuid}`],
  ["POST", `${tenant}/phase2/archive/(?:cv|jd)/${uuid}/restore`],
  ["POST", `${tenant}/phase2/archive/(?:cv|jd)/${uuid}`],
  ["DELETE", `${tenant}/phase2/archive/(?:cv|jd)/${uuid}`],
  ["GET", `${tenant}/phase2/jds/${uuid}`],
  ["PATCH", `${tenant}/phase2/jds/${uuid}`],
  ["PATCH", `${tenant}/phase2/jds/${uuid}/status`],
  ["POST", `${tenant}/phase2/jds/${uuid}/publish`],
  ["GET", `${tenant}/phase2/matches`],
  ["GET", `${tenant}/phase2/matches/${uuid}/${uuid}`],
  ["POST", `${tenant}/phase2/matches/${uuid}/${uuid}/decision`],
  ["GET", `${tenant}/ats/inbox`],
  ["POST", `${tenant}/ats/alerts/${uuid}`],
  ["POST", `${tenant}/ats/phones/${uuid}`],
  ["POST", `${tenant}/ats/applications/${uuid}/mail`],
  ["GET", `${tenant}/ats/pipeline`],
  ["GET", `${tenant}/ats/insights`],
  ["GET", `${tenant}/ats/insights/calls`],
  ["POST", `${tenant}/ats/insights/briefing`],
  ["GET", `${tenant}/ats/applications/${uuid}`],
  ["POST", `${tenant}/ats/applications/${uuid}/actions`],
  ["POST", `${tenant}/ats/applications/${uuid}/invite`],
  ["POST", `${tenant}/ats/applications/${uuid}/start-ai`],
  ["GET", `${tenant}/ats/mailbox`],
  ["POST", `${tenant}/ats/mailbox/connect`],
  ["POST", `${tenant}/ats/mailbox/callback`],
  ["POST", `${tenant}/ats/mailbox/primary`],
  ["POST", `${tenant}/ats/mailbox/disconnect`],
  ["GET", `${tenant}/ats/screenings`],
  ["GET", `${tenant}/ats/screenings/${uuid}`],
  ["POST", `${tenant}/ats/screenings/${uuid}/withdraw-consent`],
  ["GET", `${tenant}/ats/screenings/${uuid}/test-link`],
  ["GET", `${tenant}/ats/screenings/${uuid}/attempts/${uuid}`],
  ["GET", `${tenant}/ats/screenings/${uuid}/attempts/${uuid}/audio`],
  ["GET", `${tenant}/ats/screenings/${uuid}/attempts/${uuid}/waveform`],
  ["POST", `${tenant}/ats/screenings/${uuid}/attempts/${uuid}/align`],
  ["GET", `${tenant}/ats/question-sets`],
  ["GET", `${tenant}/ats/question-sets/${uuid}`],
  ["POST", `${tenant}/ats/question-sets`],
  ["POST", `${tenant}/ats/question-sets/import`],
  ["PATCH", `${tenant}/ats/openings/${uuid}/screening-information`],
  ["POST", `${tenant}/ats/question-sets/${uuid}/assign`],
  ["GET", `${tenant}/screening-hours`],
  ["PATCH", `${tenant}/screening-hours`],
  ["GET", `${tenant}/voice-settings`],
  ["PATCH", `${tenant}/voice-settings`],
  ["GET", `${tenant}/voice-settings/${voiceProvider}/voices`],
  ["GET", `${tenant}/voice-settings/${voiceProvider}/sample`],
  ["POST", `${tenant}/voice-settings/keys`],
  ["DELETE", `${tenant}/voice-settings/keys/${voiceProvider}`],
  ["GET", `${tenant}/retention-settings`],
  ["PATCH", `${tenant}/retention-settings`],
  ["PATCH", `${tenant}/members/${uuid}`],
  ["GET", `${tenant}/members`],
  ["GET", `${tenant}/member-invites`],
  ["POST", `${tenant}/member-invites`],
  ["DELETE", `${tenant}/member-invites/${uuid}`],
  ["DELETE", `${tenant}/members/${uuid}`],
].map(([method, path]) => ({ method, pattern: new RegExp(`^${path}$`) }));

type ProxyOptions = {
  token: string | null;
  baseURL?: string;
  origin: string;
  fetcher?: typeof fetch;
};

function error(code: string, message: string, status: number) {
  return Response.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

// Only named business resources are reachable. Credentials stay on the server.
export async function forwardRecruitmentRequest(
  request: Request,
  segments: string[],
  options: ProxyOptions,
): Promise<Response> {
  if (!options.token)
    return error("UNAUTHENTICATED", "Sign in to continue.", 401);
  const path = `/${segments.join("/")}`;
  if (
    !rules.some(
      (rule) => rule.method === request.method && rule.pattern.test(path),
    )
  ) {
    return error("RESOURCE_NOT_FOUND", "This endpoint is not available.", 404);
  }
  if (
    request.method !== "GET" &&
    request.headers.get("origin") !== options.origin
  ) {
    return error(
      "ORIGIN_REJECTED",
      "Refresh this page before trying again.",
      403,
    );
  }
  if (!options.baseURL)
    return error(
      "API_UNAVAILABLE",
      "The backend is unavailable. Start the local stack and retry.",
      503,
    );
  let base: URL;
  try {
    base = apiOrigin(options.baseURL);
  } catch {
    return error(
      "API_UNAVAILABLE",
      "The backend address is not configured correctly.",
      503,
    );
  }
  const target = new URL(`/api/v1${path}`, base);
  const incoming = new URL(request.url);
  const allowedQuery = path.endsWith("/ats/pipeline")
    ? ["limit", "offset", "opening", "candidate", "step", "q", "interview_ready"]
    : path.endsWith("/ats/question-sets")
      ? ["opening", "limit", "offset", "q"]
      : path.endsWith("/ats/screenings")
        ? ["opening", "limit", "offset", "q", "status", "sort", "direction", "result", "days", "every_call"]
      : path.endsWith("/ats/insights/calls")
        ? ["opening", "days", "every_call"]
      : path.endsWith("/phase2/matches")
        ? ["limit", "offset", "mode", "sort", "direction", "jd", "cv", "run", "score_band"]
        : path.endsWith("/phase2/jds")
          ? ["limit", "offset", "q", "category", "status", "sort", "direction"]
          : path.endsWith("/phase2/cvs")
            ? ["limit", "offset", "q", "status", "sort", "direction", "needs_details", "city", "state", "source"]
            : path.endsWith("/phase2/email-intake") ? ["offset"]
            : path.endsWith("/sample") ? ["voice", "language"]
            : path.endsWith("/phase2/batches")
              ? ["limit", "offset", "direction"]
              : [];
  for (const key of incoming.searchParams.keys()) {
    if (!allowedQuery.includes(key))
      return error("INVALID_QUERY", "Unsupported query parameter.", 400);
  }
  target.search = incoming.search;
  const headers = new Headers({ Authorization: `Bearer ${options.token}` });
  const audio = request.method === "GET" &&
    ((path.includes("/ats/screenings/") && path.endsWith("/audio")) || path.endsWith("/sample"));
  const range = request.headers.get("Range");
  if (audio && range) headers.set("Range", range);
  const contentType = request.headers.get("content-type");
  const archiveDelete = request.method === "DELETE" && /\/phase2\/archive\/(?:cv|jd)\//.test(path);
  const upload = request.method === "POST" && (
    path.endsWith("/ats/question-sets/import") ||
    /\/phase2\/batches\/[^/]+\/files\/[^/]+$/.test(path)
  );
  if (request.method === "POST" || request.method === "PATCH" || archiveDelete) {
    if (
      !contentType ||
      !(
        upload
          ? /^multipart\/form-data;.*boundary=/i
          : /^application\/json(?:;|$)/i
      ).test(contentType)
    ) {
      return error(
        "UNSUPPORTED_MEDIA_TYPE",
        "Use JSON or a supported CV upload.",
        415,
      );
    }
    headers.set("content-type", contentType);
  }
  const key = request.headers.get("idempotency-key");
  if (key) headers.set("idempotency-key", key);
  const deadline = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const body =
      request.method === "GET"
        ? undefined
        : await readBody(
            request,
            upload
              ? 10 * 1024 * 1024 + 65536
              : path.includes("/phase2/jds") || path.endsWith("/phase2/batches") || path.endsWith("/ats/question-sets")
                ? 512 * 1024
                : 65536,
          );
    // The deadline covers the request and buffered JSON bodies; it is cleared on return, so streamed audio can play past it.
    timer = setTimeout(
      () => deadline.abort(new DOMException("The backend timed out.", "TimeoutError")),
      path.endsWith("/ats/question-sets/import") || path.endsWith("/ats/insights/briefing") ? 180000 : upload ? 60000 : 15000,
    );
    const upstream = await (options.fetcher ?? fetch)(target, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      redirect: "error",
      signal: deadline.signal,
    });
    if (upstream.status === 204)
      return new Response(null, {
        status: 204,
        headers: { "Cache-Control": "no-store" },
      });
    if (audio && [200, 206, 416].includes(upstream.status)) {
      const mediaHeaders = new Headers({
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      });
      for (const key of ["Accept-Ranges", "Content-Range", "Content-Length", "Content-Type"]) {
        const value = upstream.headers.get(key);
        if (value) mediaHeaders.set(key, value);
      }
      return new Response(upstream.body, { status: upstream.status, headers: mediaHeaders });
    }
    if (!upstream.headers.get("content-type")?.includes("application/json")) {
      return error(
        "API_UNAVAILABLE",
        "The backend returned an unexpected response.",
        502,
      );
    }
    const responseHeaders: Record<string, string> = {
      "Cache-Control": "no-store",
    };
    return Response.json(await upstream.json(), {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (cause) {
    if (cause instanceof RangeError)
      return error("FILE_TOO_LARGE", "Upload a CV no larger than 10 MB.", 413);
    return error(
      "API_UNAVAILABLE",
      "The backend could not be reached. Retry when it is running.",
      503,
    );
  } finally {
    clearTimeout(timer);
  }
}
