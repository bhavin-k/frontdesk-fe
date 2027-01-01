import { afterEach, describe, expect, it, vi } from "vitest";
import { forwardRecruitmentRequest } from "@/lib/recruitment/proxy";

const tenant = "41e504d3-fc78-4d41-9b73-795c08cc6ec0";
const batch = "c25aaba2-ef44-48a1-b5e0-f9249607ae26";
const file = "eda65b70-3527-45fc-85fa-77f9b83b0717";
const origin = "http://localhost:3100";
const baseURL = "http://127.0.0.1:8000";

describe("Phase 2 server bridge", () => {
  it("forwards location filters, screening catalog, waveform, and bank detail", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ items: [] }));
    const options = { token: "fixture-session", baseURL, origin, fetcher };
    for (const [route, query] of [
      ["phase2/cvs", "?city=Pune&state=Maharashtra&source=email"],
      ["phase2/matches", "?mode=history&score_band=50-75"],
      ["ats/screenings", "?status=completed&sort=score&direction=desc"],
      ["ats/screenings", "?result=completed&days=30&every_call=true"],
      ["ats/insights/calls", `?opening=${file}&days=30&every_call=true`],
      [`ats/screenings/${batch}/attempts/${file}/waveform`, ""],
      ["ats/question-sets", "?limit=20&offset=20&q=backend"],
      [`ats/question-sets/${file}`, ""],
    ]) {
      const path = ["tenants", tenant, ...route.split("/")];
      const request = new Request(origin + "/api/recruitment/" + path.join("/") + query);
      expect((await forwardRecruitmentRequest(request, path, options)).status).toBe(200);
      expect(String(fetcher.mock.calls.at(-1)?.[0])).toBe(baseURL + "/api/v1/" + path.join("/") + query);
    }
  });
  it("forwards voice settings and plays voice samples", async () => {
    const call = (method: string, route: string, fetcher: typeof fetch, body?: string) => {
      const path = ["tenants", tenant, "voice-settings", ...route.split("?")[0].split("/").filter(Boolean)];
      const query = route.includes("?") ? "?" + route.split("?")[1] : "";
      return forwardRecruitmentRequest(new Request(origin + "/api/recruitment/" + path.join("/") + query, {
        method, body, headers: { Origin: origin, ...(body ? { "content-type": "application/json" } : {}) },
      }), path, { token: "fixture-session", baseURL, origin, fetcher });
    };
    const json = vi.fn<typeof fetch>(async () => Response.json({}));
    for (const [method, route, body] of [["GET", ""], ["PATCH", "", "{}"], ["GET", "sarvam/voices"],
      ["POST", "keys", "{}"], ["DELETE", "keys/openai"]])
      expect((await call(method, route, json, body)).status).toBe(200);
    expect((await call("GET", "other/voices", json)).status).toBe(404);
    expect((await call("GET", "sarvam/sample?text=hello", json)).status).toBe(400);

    const audio = vi.fn<typeof fetch>(async () => new Response("wave", { headers: { "content-type": "audio/wav" } }));
    const sample = await call("GET", "sarvam/sample?voice=ishita_enhi_customer&language=en-IN", audio);
    expect(sample.headers.get("content-type")).toBe("audio/wav");
    expect(await sample.text()).toBe("wave");
  });
  it("forwards the missing details filter for the candidate catalog", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ items: [] }));
    const options = { token: "fixture-session", baseURL, origin, fetcher };
    const path = ["tenants", tenant, "phase2", "cvs"];
    const request = new Request(origin + "/api/recruitment/" + path.join("/") + "?needs_details=true");
    expect((await forwardRecruitmentRequest(request, path, options)).status).toBe(200);
    expect(String(fetcher.mock.calls[0][0])).toBe(baseURL + "/api/v1/" + path.join("/") + "?needs_details=true");
    const jdPath = ["tenants", tenant, "phase2", "jds"];
    expect((await forwardRecruitmentRequest(request, jdPath, options)).status).toBe(400);
  });

  it("forwards the tenant's email intake list with authorization", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ items: [] }));
    const path = ["tenants", tenant, "phase2", "email-intake"];
    const response = await forwardRecruitmentRequest(
      new Request(origin + "/api/recruitment/" + path.join("/")),
      path, { token: "fixture-session", baseURL, origin, fetcher },
    );
    expect(response.status).toBe(200);
    expect(String(fetcher.mock.calls[0][0])).toBe(baseURL + "/api/v1/" + path.join("/"));
    expect(new Headers(fetcher.mock.calls[0][1]?.headers).get("authorization")).toBe("Bearer fixture-session");
  });

  it("forwards one authorized multipart upload and disables caching", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ files: [] }));
    const path = ["tenants", tenant, "phase2", "batches", batch, "files", file];
    const form = new FormData();
    form.set("file", new File(["fictional"], "candidate.pdf", { type: "application/pdf" }));
    const request = new Request(origin + "/api/recruitment/" + path.join("/"), {
      method: "POST", headers: { Origin: origin }, body: form,
    });

    const response = await forwardRecruitmentRequest(request, path, {
      token: "fixture-session", baseURL, origin, fetcher,
    });

    expect(response.status).toBe(200);
    expect(fetcher).toHaveBeenCalledOnce();
    const [url, requestOptions] = fetcher.mock.calls[0];
    expect(String(url)).toBe(baseURL + "/api/v1/" + path.join("/"));
    expect(new Headers(requestOptions?.headers).get("authorization")).toBe("Bearer fixture-session");
    expect(requestOptions?.cache).toBe("no-store");
  });

  it("allows the match mode query and blocks unlisted routes before forwarding", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ items: [] }));
    const options = { token: "fixture-session", baseURL, origin, fetcher };
    const path = ["tenants", tenant, "phase2", "matches"];
    const request = new Request(origin + "/api/recruitment/" + path.join("/") + "?mode=history");

    const response = await forwardRecruitmentRequest(request, path, options);
    const blocked = await forwardRecruitmentRequest(request, [...path, "unknown"], options);

    expect(response.status).toBe(200);
    expect(blocked.status).toBe(404);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("preserves scoped catalog filters and only forwards bounded evidence page routes", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ items: [] }));
    const options = { token: "fixture-session", baseURL, origin, fetcher };
    const phase2 = ["tenants", tenant, "phase2"];
    const catalog = [...phase2, "jds"];
    const query = "?sort=name&direction=asc&limit=20&offset=20&category=backend&q=Engineer";
    const request = new Request(origin + "/api/recruitment/" + catalog.join("/") + query);
    expect((await forwardRecruitmentRequest(request, catalog, options)).status).toBe(200);
    const forwarded = new URL(String(fetcher.mock.calls[0][0]));
    expect(Object.fromEntries(forwarded.searchParams)).toEqual(Object.fromEntries(new URLSearchParams(query)));

    const preview = [...phase2, "files", file, "pages", "2"];
    const pageRequest = new Request(origin + "/api/recruitment/" + preview.join("/"));
    expect((await forwardRecruitmentRequest(pageRequest, preview, options)).status).toBe(200);
    expect((await forwardRecruitmentRequest(pageRequest, [...preview.slice(0, -1), "0"], options)).status).toBe(404);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("forwards rematch, opening status, archive, and archive-only delete routes", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ status: "queued" }));
    const options = { token: "fixture-session", baseURL, origin, fetcher };
    const root = ["tenants", tenant, "phase2"];
    const archived = [...root, "archive", "cv", file];
    for (const [method, path, body] of [
      ["POST", [...root, "cvs", file, "rematch"], JSON.stringify({ request_id: batch })],
      ["PATCH", [...root, "jds", file, "status"], JSON.stringify({ revision_id: batch, status: "closed" })],
      ["POST", archived, "{}"],
      ["DELETE", archived, JSON.stringify({ confirmed: true, matches: 4, applications: 1 })],
    ] as const) {
      const request = new Request(origin + "/api/recruitment/" + path.join("/"), {
        method, headers: { Origin: origin, "Content-Type": "application/json" }, body,
      });
      expect((await forwardRecruitmentRequest(request, [...path], options)).status).toBe(200);
    }
    const deletionOptions = fetcher.mock.calls[3][1];
    expect(new Headers(deletionOptions?.headers).get("content-type")).toBe("application/json");
    expect(await new Response(deletionOptions?.body).json()).toEqual({
      confirmed: true, matches: 4, applications: 1,
    });
    const unsafeDelete = new Request(origin + "/api/recruitment/" + root.join("/"), {
      method: "DELETE", headers: { Origin: origin },
    });
    expect((await forwardRecruitmentRequest(unsafeDelete, [...root, "cvs", file], options)).status).toBe(404);
    const history = [...root, "matches"];
    const historyUrl = origin + "/api/recruitment/" + history.join("/") + "?mode=history&run=" + batch;
    expect((await forwardRecruitmentRequest(new Request(historyUrl), history, options)).status).toBe(200);
    expect(String(fetcher.mock.calls.at(-1)?.[0])).toContain("run=" + batch);
    expect(fetcher).toHaveBeenCalledTimes(5);
  });
});

it("forwards an HR record of a withdrawn call consent", async () => {
  const fetcher = vi.fn<typeof fetch>(async () => Response.json({ status: "consent_withdrawn" }));
  const path = ["tenants", tenant, "ats", "screenings", file, "withdraw-consent"];
  const request = new Request(origin + "/api/recruitment/" + path.join("/"), {
    method: "POST", headers: { origin, "content-type": "application/json" }, body: "{}",
  });
  const response = await forwardRecruitmentRequest(request, path, { token: "fixture-session", baseURL, origin, fetcher });
  expect(await response.json()).toEqual({ status: "consent_withdrawn" });
  expect(String(fetcher.mock.calls[0][0])).toBe(baseURL + "/api/v1/" + path.join("/"));
});

it("forwards an HR decision on a withdrawal alert", async () => {
  const fetcher = vi.fn<typeof fetch>(async () => Response.json({ status: "dismissed" }));
  const path = ["tenants", tenant, "ats", "alerts", file];
  const request = new Request(origin + "/api/recruitment/" + path.join("/"), {
    method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ decision: "dismiss" }),
  });
  const response = await forwardRecruitmentRequest(request, path, { token: "fixture-session", baseURL, origin, fetcher });
  expect(await response.json()).toEqual({ status: "dismissed" });
  expect(String(fetcher.mock.calls[0][0])).toBe(baseURL + "/api/v1/" + path.join("/"));
});

describe("recruitment bridge timeouts", () => {
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
  const audioPath = ["tenants", tenant, "ats", "screenings", batch, "attempts", file, "audio"];
  const audioRequest = () => new Request(origin + "/api/recruitment/" + audioPath.join("/"));

  it("keeps streaming a recording after the response headers arrive", async () => {
    vi.useFakeTimers();
    // AbortSignal.timeout runs on real timers; route it through the fake clock so a whole-body timeout would show here.
    vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(), ms);
      return controller.signal;
    });
    let signal: AbortSignal | undefined;
    let push: ReadableStreamDefaultController<Uint8Array> | undefined;
    const fetcher = vi.fn<typeof fetch>(async (_url, init) => {
      signal = init?.signal ?? undefined;
      return new Response(new ReadableStream<Uint8Array>({ start: (controller) => { push = controller; } }),
        { headers: { "content-type": "audio/wav" } });
    });
    const response = await forwardRecruitmentRequest(audioRequest(), audioPath, { token: "fixture-session", baseURL, origin, fetcher });
    expect(response.status).toBe(200);
    const reader = response.body!.getReader();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(signal?.aborted).toBe(false);
    push?.enqueue(new Uint8Array([1, 2, 3]));
    push?.close();
    expect((await reader.read()).value).toEqual(new Uint8Array([1, 2, 3]));
  });

  it("still times out a backend that never sends headers", async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn<typeof fetch>((_url, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
    }));
    const pending = forwardRecruitmentRequest(audioRequest(), audioPath, { token: "fixture-session", baseURL, origin, fetcher });
    await vi.advanceTimersByTimeAsync(15_000);
    expect((await pending).status).toBe(503);
  });
});
