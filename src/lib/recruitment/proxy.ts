import { apiOrigin, readBody } from "./http";

const uuid =
  "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";
const tenant = `/tenants/${uuid}`;
const rules = [
  ["GET", "/me"],
  ["GET", "/dashboard-bootstrap"],
  ["POST", "/tenants"],
  ["GET", tenant],
  ["GET", `${tenant}/overview`],
  ["GET", `${tenant}/openings`],
  ["POST", `${tenant}/openings`],
  ["GET", `${tenant}/openings/${uuid}`],
  ["GET", `${tenant}/openings/${uuid}/candidates`],
  ["PATCH", `${tenant}/openings/${uuid}/presentation`],
  ["PATCH", `${tenant}/openings/${uuid}`],
  ["POST", `${tenant}/openings/${uuid}/actions`],
  ["GET", `${tenant}/openings/${uuid}/documents`],
  ["POST", `${tenant}/openings/${uuid}/documents`],
  ["GET", `${tenant}/openings/${uuid}/documents/${uuid}/file`],
  ["DELETE", `${tenant}/openings/${uuid}/documents/${uuid}`],
  ["POST", `${tenant}/openings/${uuid}/cv-uploads`],
  ["GET", `${tenant}/cv-uploads`],
  ["POST", `${tenant}/phase2/batches`],
  ["GET", `${tenant}/phase2/batches`],
  ["GET", `${tenant}/phase2/batches/${uuid}`],
  ["POST", `${tenant}/phase2/batches/${uuid}/files/${uuid}`],
  ["GET", `${tenant}/phase2/files/${uuid}`],
  ["GET", `${tenant}/phase2/files/${uuid}/pages/(?:[1-9]|[12][0-9]|30)`],
  ["POST", `${tenant}/phase2/files/${uuid}/retry`],
  ["PATCH", `${tenant}/phase2/files/${uuid}/identity`],
  ["GET", `${tenant}/phase2/summary`],
  ["GET", `${tenant}/phase2/jds`],
  ["GET", `${tenant}/phase2/cvs`],
  ["GET", `${tenant}/phase2/cvs/${uuid}`],
  ["POST", `${tenant}/phase2/cvs/${uuid}/rematch`],
  ["GET", `${tenant}/phase2/archive/(?:cv|jd)/${uuid}`],
  ["POST", `${tenant}/phase2/archive/(?:cv|jd)/${uuid}`],
  ["DELETE", `${tenant}/phase2/archive/(?:cv|jd)/${uuid}`],
  ["GET", `${tenant}/phase2/jds/${uuid}`],
  ["PATCH", `${tenant}/phase2/jds/${uuid}`],
  ["POST", `${tenant}/phase2/jds/${uuid}/publish`],
  ["GET", `${tenant}/phase2/matches`],
  ["GET", `${tenant}/phase2/matches/${uuid}/${uuid}`],
  ["POST", `${tenant}/phase2/matches/${uuid}/${uuid}/decision`],
  ["GET", `${tenant}/ats/pipeline`],
  ["GET", `${tenant}/ats/applications/${uuid}`],
  ["POST", `${tenant}/ats/applications/${uuid}/actions`],
  ["POST", `${tenant}/ats/applications/${uuid}/invite`],
  ["POST", `${tenant}/ats/applications/${uuid}/start-ai`],
  ["GET", `${tenant}/ats/mailbox`],
  ["POST", `${tenant}/ats/mailbox/connect`],
  ["POST", `${tenant}/ats/mailbox/callback`],
  ["GET", `${tenant}/ats/screenings/${uuid}`],
  ["GET", `${tenant}/ats/screenings/${uuid}/test-link`],
  ["GET", `${tenant}/ats/screenings/${uuid}/attempts/${uuid}`],
  ["GET", `${tenant}/ats/screenings/${uuid}/attempts/${uuid}/audio`],
  ["GET", `${tenant}/ats/question-sets`],
  ["POST", `${tenant}/ats/question-sets`],
  ["POST", `${tenant}/ats/question-sets/import`],
  ["POST", `${tenant}/ats/question-sets/${uuid}/assign`],
  ["GET", `${tenant}/cv-uploads/${uuid}`],
  ["GET", `${tenant}/cv-uploads/${uuid}/file`],
  ["GET", `${tenant}/mailbox-providers`],
  ["GET", `${tenant}/mailboxes`],
  ["POST", `${tenant}/mailboxes`],
  ["POST", `${tenant}/mailboxes/imap`],
  ["POST", `${tenant}/mailboxes/${uuid}/imap-credentials`],
  ["GET", `${tenant}/mailboxes/${uuid}`],
  ["PATCH", `${tenant}/mailboxes/${uuid}`],
  ["DELETE", `${tenant}/mailboxes/${uuid}`],
  ["GET", `${tenant}/mailboxes/${uuid}/folders`],
  ["POST", `${tenant}/mailboxes/${uuid}/sync`],
  ["POST", "/mailbox-oauth/(gmail|microsoft)/callback"],
  ["GET", `${tenant}/mail-intake`],
  ["GET", `${tenant}/candidates`],
  ["GET", `${tenant}/candidates/${uuid}`],
  ["PATCH", `${tenant}/candidates/${uuid}`],
  ["GET", `${tenant}/candidates/${uuid}/resumes`],
  ["GET", `${tenant}/identity-reviews`],
  ["GET", `${tenant}/identity-reviews/${uuid}`],
  ["POST", `${tenant}/identity-reviews/${uuid}/resolve`],
  ["GET", `${tenant}/applications/${uuid}`],
  ["GET", `${tenant}/applications/${uuid}/match-results`],
  ["GET", `${tenant}/applications/${uuid}/role-assessments/${uuid}`],
  ["POST", `${tenant}/applications/${uuid}/review-decisions`],
  ["GET", `${tenant}/review-queue`],
  ["GET", `${tenant}/screening-requests`],
  ["GET", `${tenant}/screening-requests/${uuid}`],
  ["POST", `${tenant}/screening-requests/${uuid}/actions`],
  ["GET", `${tenant}/screening-settings`],
  ["PATCH", `${tenant}/screening-settings`],
  ["GET", `${tenant}/retention-settings`],
  ["PATCH", `${tenant}/retention-settings`],
  ["GET", `${tenant}/openings/${uuid}/publication`],
  ["PATCH", `${tenant}/openings/${uuid}/publication`],
  ["GET", `${tenant}/openings/${uuid}/public-applications`],
  ["POST", `${tenant}/authoring/job-description`],
  ["POST", `${tenant}/authoring/interview-questions`],
  ["GET", `${tenant}/company-services`],
  ["GET", `${tenant}/usage`],
  ["GET", `${tenant}/notifications`],
  ["GET", `${tenant}/email-templates`],
  ["POST", `${tenant}/email-templates`],
  ["PATCH", `${tenant}/email-templates/${uuid}`],
  ["POST", `${tenant}/email-preview`],
  ["POST", `${tenant}/email-messages`],
  ["GET", `${tenant}/candidates/${uuid}/email-preference`],
  ["PATCH", `${tenant}/candidates/${uuid}/email-preference`],
  ["GET", `${tenant}/hiring-analytics`],
  ["GET", `${tenant}/search`],
  ["GET", `${tenant}/alerts`],
  ["POST", `${tenant}/alerts/${uuid}/read`],
  ["GET", `${tenant}/openings/${uuid}/ranking-rubric`],
  ["POST", `${tenant}/openings/${uuid}/ranking-rubric`],
  ["GET", `${tenant}/applications/${uuid}/rankings`],
  ["POST", `${tenant}/applications/${uuid}/rankings`],
  ["GET", `${tenant}/interviews`],
  ["POST", `${tenant}/interviews`],
  ["POST", `${tenant}/interviews/${uuid}/actions`],
  ["GET", `${tenant}/interviews/${uuid}/scorecards`],
  ["POST", `${tenant}/interviews/${uuid}/scorecards`],
  ["GET", `${tenant}/agent-settings`],
  ["PATCH", `${tenant}/agent-settings`],
  ["GET", `${tenant}/pipeline`],
  ["GET", `${tenant}/candidates/${uuid}/applications`],
  ["POST", `${tenant}/candidates/${uuid}/applications`],
  ["GET", `${tenant}/candidates/${uuid}/activity`],
  ["GET", `${tenant}/candidates/${uuid}/detail-context`],
  ["POST", `${tenant}/candidates/${uuid}/notes`],
  ["PATCH", `${tenant}/candidates/${uuid}/tags`],
  ["POST", `${tenant}/applications/${uuid}/stage`],
  ["GET", `${tenant}/talent-pools`],
  ["POST", `${tenant}/talent-pools`],
  ["PATCH", `${tenant}/talent-pools/${uuid}`],
  ["GET", `${tenant}/talent-pools/${uuid}/members`],
  ["POST", `${tenant}/talent-pools/${uuid}/members`],
  ["DELETE", `${tenant}/talent-pools/${uuid}/members/${uuid}`],
  ["GET", `${tenant}/dictionaries`],
  ["POST", `${tenant}/dictionaries`],
  ["DELETE", `${tenant}/dictionaries/${uuid}`],
  ["PATCH", `${tenant}/members/${uuid}`],
  ["GET", `${tenant}/members`],
  ["POST", `${tenant}/members`],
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
  for (const key of incoming.searchParams.keys()) {
    if (
      !(
        /\/openings\/[^/]+\/candidates$/.test(path)
          ? [
              "q",
              "stage",
              "source",
              "location",
              "alerts",
              "min_score",
              "min_experience",
              "sort",
              "direction",
              "limit",
              "offset",
            ]
          : path === "/dashboard-bootstrap"
            ? ["tenant_id"]
            : path.endsWith("/search")
              ? ["q"]
              : path.endsWith("/hiring-analytics")
                ? ["days"]
                : path.endsWith("/overview")
                  ? ["opening_id", "days"]
                  : /\/openings$/.test(path)
                    ? ["limit", "offset", "status"]
                    : /\/documents\//.test(path)
                      ? ["expected_revision"]
                      : path.endsWith("/ats/pipeline")
                        ? ["limit", "offset", "opening", "candidate", "step", "q"]
                        : path.endsWith("/ats/question-sets")
                          ? ["opening"]
                          : path.endsWith("/phase2/matches")
                        ? ["limit", "offset", "mode", "sort", "direction", "jd", "cv", "run"]
                        : path.endsWith("/phase2/jds")
                          ? ["limit", "offset", "q", "category", "status", "sort", "direction"]
                          : path.endsWith("/phase2/cvs")
                            ? ["limit", "offset", "q", "status", "sort", "direction"]
                            : path.endsWith("/phase2/batches")
                              ? ["limit", "offset", "direction"]
                              : path.endsWith("/cv-uploads")
                                ? ["limit", "offset", "opening_id"]
                                : path.endsWith("/detail-context")
                                  ? ["application_id"]
                                  : ["limit", "offset"]
      ).includes(key)
    )
      return error("INVALID_QUERY", "Unsupported query parameter.", 400);
  }
  target.search = incoming.search;
  const headers = new Headers({ Authorization: `Bearer ${options.token}` });
  const audio = request.method === "GET" && path.includes("/ats/screenings/") && path.endsWith("/audio");
  const range = request.headers.get("Range");
  if (audio && range) headers.set("Range", range);
  const contentType = request.headers.get("content-type");
  const archiveDelete = request.method === "DELETE" && /\/phase2\/archive\/(?:cv|jd)\//.test(path);
  const upload = request.method === "POST" && (
    path.endsWith("/cv-uploads") ||
    path.endsWith("/ats/question-sets/import") ||
    /\/phase2\/batches\/[^/]+\/files\/[^/]+$/.test(path)
  );
  const imapVerification =
    request.method === "POST" &&
    (path.endsWith("/mailboxes/imap") || path.endsWith("/imap-credentials"));
  const applicationReview =
    /\/applications\/[^/]+(?:\/(?:match-results|review-decisions))?$/.test(
      path,
    );
  const openingSave =
    (request.method === "POST" && /\/openings$/.test(path)) ||
    (request.method === "PATCH" && /\/openings\/[^/]+$/.test(path));
  const jobFiles =
    request.method === "POST" &&
    (path.endsWith("/openings") || path.endsWith("/documents")) &&
    /^multipart\/form-data;.*boundary=/i.test(contentType ?? "");
  if (request.method === "POST" || request.method === "PATCH" || archiveDelete) {
    if (
      !contentType ||
      !(
        upload || jobFiles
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
  try {
    const body =
      request.method === "GET"
        ? undefined
        : await readBody(
            request,
            jobFiles
              ? 51 * 1024 * 1024
              : upload
                ? 10 * 1024 * 1024 + 65536
                : path.includes("/openings") || path.endsWith("/phase2/batches")
                  ? 512 * 1024
                  : 65536,
          );
    const upstream = await (options.fetcher ?? fetch)(target, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(
        path.includes("/authoring/") || path.endsWith("/ats/question-sets/import")
          ? 180000
          : upload ||
              jobFiles ||
              imapVerification ||
              applicationReview ||
              openingSave
            ? 60000
            : 15000,
      ),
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
      const mime = upstream.headers.get("content-type")?.split(";")[0];
      const extensions: Record<string, string> = {
        "application/pdf": "pdf",
        "application/msword": "doc",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
          "docx",
      };
      if (
        request.method === "GET" &&
        path.endsWith("/file") &&
        upstream.ok &&
        mime &&
        extensions[mime]
      ) {
        const bytes = await readBody(upstream, 10 * 1024 * 1024);
        return new Response(bytes, {
          status: 200,
          headers: {
            "Content-Type": mime,
            "Content-Disposition": `attachment; filename="cv.${extensions[mime]}"`,
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
          },
        });
      }
      return error(
        "API_UNAVAILABLE",
        "The backend returned an unexpected response.",
        502,
      );
    }
    const responseHeaders: Record<string, string> = {
      "Cache-Control": "no-store",
    };
    if (
      process.env.NODE_ENV === "development" &&
      path === "/dashboard-bootstrap"
    ) {
      const timings = upstream.headers
        .get("Server-Timing")
        ?.split(",")
        .map((value) => value.trim())
        .filter((value) =>
          /^(auth_checkout|authentication|memberships|candidate_checkout|candidates|total);dur=\d+(?:\.\d+)?$/.test(
            value,
          ),
        );
      if (timings?.length)
        responseHeaders["Server-Timing"] = timings.join(", ");
    }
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
  }
}
