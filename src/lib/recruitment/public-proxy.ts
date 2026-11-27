import { apiOrigin, readBody } from "./http";

const uuid =
  "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";
function failure(code: string, message: string, status: number) {
  return Response.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
export async function forwardPublicCareerRequest(
  request: Request,
  path: string[],
  options: { baseURL?: string; origin: string; fetcher?: typeof fetch },
) {
  const resource = path.join("/");
  if (
    !(
      request.method === "GET" &&
      new RegExp(`^jobs(?:/${uuid})?$`).test(resource)
    ) &&
    !(
      request.method === "POST" &&
      new RegExp(`^jobs/${uuid}/apply$`).test(resource)
    )
  )
    return failure("NOT_FOUND", "This endpoint is not available.", 404);
  if (new URL(request.url).search)
    return failure("INVALID_QUERY", "Unsupported query parameters.", 400);
  if (
    request.method === "POST" &&
    request.headers.get("origin") !== options.origin
  )
    return failure(
      "ORIGIN_REJECTED",
      "Reload the application page and try again.",
      403,
    );
  if (!options.baseURL)
    return failure("UNAVAILABLE", "The careers service is unavailable.", 503);
  try {
    const headers = new Headers();
    if (request.method === "POST") {
      const mime = request.headers.get("content-type") ?? "";
      if (!/^multipart\/form-data;.*boundary=/i.test(mime))
        return failure(
          "INVALID_UPLOAD",
          "Use the form provided on this page.",
          415,
        );
      const key = request.headers.get("idempotency-key") ?? "";
      if (key.length < 8 || key.length > 128)
        return failure("INVALID_REQUEST", "Refresh the application form.", 400);
      headers.set("Content-Type", mime);
      headers.set("Idempotency-Key", key);
    }
    const body =
      request.method === "POST"
        ? await readBody(request, 11 * 1024 * 1024)
        : undefined;
    const response = await (options.fetcher ?? fetch)(
      new URL(`/api/v1/public/${resource}`, apiOrigin(options.baseURL)),
      {
        method: request.method,
        headers,
        body,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(60000),
      },
    );
    if (!response.headers.get("content-type")?.includes("application/json"))
      return failure("UNAVAILABLE", "The careers service is unavailable.", 502);
    return Response.json(await response.json(), {
      status: response.status,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return failure(
      error instanceof RangeError ? "UPLOAD_TOO_LARGE" : "UNAVAILABLE",
      error instanceof RangeError
        ? "Choose a CV up to 10 MB."
        : "The careers service could not be reached.",
      error instanceof RangeError ? 413 : 503,
    );
  }
}
