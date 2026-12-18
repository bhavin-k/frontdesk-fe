import { recruitmentRequest } from "@/lib/recruitment-api";

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const base = new URL(process.env.APP_BASE_URL ?? "http://localhost:3100");
  const destination = new URL("/dashboard/settings/integrations", base);
  const { searchParams } = new URL(request.url);
  const tenant = searchParams.get("tenant");
  const state = searchParams.get("mailbox_state") ?? searchParams.get("gmail_state");
  const provider = searchParams.get("provider") === "outlook" ? "outlook" : "gmail";
  const headers = new Headers({
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
  });
  if (tenant && state && uuid.test(tenant) && uuid.test(state) && searchParams.get("status") !== "failed") {
    const path = ["tenants", tenant, "ats", "mailbox", "callback"];
    const response = await recruitmentRequest(new Request(
      new URL("/api/recruitment/" + path.join("/"), base),
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: base.origin },
        body: JSON.stringify({ state, provider }),
      },
    ), path);
    if (response.ok) {
      destination.searchParams.set("screeningMailbox", "connected");
      headers.set("Set-Cookie",
        `recruitment-business=${tenant}; Path=/; Max-Age=31536000; SameSite=Lax${base.protocol === "https:" ? "; Secure" : ""}`);
    }
  }
  if (!destination.searchParams.has("screeningMailbox")) {
    destination.searchParams.set("screeningMailbox", "failed");
  }
  destination.searchParams.set("provider", provider);
  headers.set("Location", destination.toString());
  return new Response(null, { status: 303, headers });
}
