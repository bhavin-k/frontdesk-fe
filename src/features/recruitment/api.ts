import { formatDateTime, readStoredTimeFormatPreference } from "@/lib/locale";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: string,
  ) {
    super(message);
  }
}

const loginRedirectKey = "frontdesk.login-redirect-at";

// The web session is gone, so send the user to sign in instead of showing an error.
// The timestamp stops a redirect loop if /login bounces straight back here.
function redirectToLogin() {
  if (typeof window === "undefined" || window.location.pathname === "/login") return;
  const last = Number(window.sessionStorage.getItem(loginRedirectKey) ?? 0);
  if (Date.now() - last < 10_000) return;
  window.sessionStorage.setItem(loginRedirectKey, String(Date.now()));
  // A full load drops cached recruitment data along with the dead session.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/login");
}

const feedback: Record<string,string> = {
  reprocess:"CV processing queued.",clear:"Miscellaneous emails cleared.",
  "member-invites":"Invite sent.","screening-hours":"Screening days and hours saved.","voice-settings":"Voice settings saved.",keys:"Key checked and saved.",
  publish:"Job description publication queued.",assign:"Question bank assigned.",invite:"Screening invitation queued.",
  "start-ai":"Screening call queued.",pause:"Automation paused.",resume:"Automation resumed.",
  archive:"Moved to archive.",restore:"Restored from archive.",rematch:"Matching queued.",
  reject:"Application rejected.",reopen:"Application reopened.",reopen_interview:"Application reopened and interview scheduled.",
  interview:"Interview scheduled.",reschedule_interview:"Interview updated.",reschedule:"New booking link queued.",
  log_call:"Call recorded.",decision:"Review decision saved.",mail:"Email queued.",phones:"Phone review saved.",
  "question-sets":"Question bank published.",import:"Import complete.",connect:"Mailbox connection started.",
  disconnect:"Mailbox disconnected.",retry:"Retry queued.",invite_sent:"Invitation queued.",
  "screening-information":"Screening requirements saved.",openings:"Opening saved.",upload:"Upload received.",
};

function notify(path:string,init:RequestInit,ok:boolean){
  if(typeof window==="undefined"||!init.method||!["PUT","PATCH","DELETE","POST"].includes(init.method.toUpperCase()))return;
  const route=path.split("?")[0].split("/");
  if(route[1]!=="tenants"||route.includes("inbox")||route.includes("preview")||route.includes("search"))return;
  // Voice settings show the reason next to the field; a generic toast would cover it.
  if(!ok && route.includes("voice-settings"))return;
  let action=route.at(-1)||"";
  if(action==="actions" && typeof init.body==="string"){
    try{action=JSON.parse(init.body).action;}catch{action="actions";}
  }
  if(route.includes("phones"))action="phones";
  const hasOwnToast=["assign","question-sets","mail","restore","rematch","disconnect"].includes(action)
    || (route.includes("phones") && !route.includes("applications"));
  const label=ok?feedback[action]||(init.method==="DELETE"?"Deleted.":"Changes saved."):"Action failed. Check the details and retry.";
  window.dispatchEvent(new CustomEvent("hr-feedback",{detail:{base:"/tenants/"+route[2],label,ok,hasOwnToast,
    path:route[3]==="ats" && route[4]==="applications"?"/dashboard/pipeline/"+route[5]:location.pathname+location.search}}));
}

export async function api<T>(
  path: string,
  init: RequestInit = {},
  signal?: AbortSignal,
): Promise<T> {
  return (await apiWithStatus<T>(path, init, signal)).data;
}

export async function apiWithStatus<T>(
  path: string,
  init: RequestInit = {},
  signal?: AbortSignal,
): Promise<{ data: T; status: number }> {
  const headers = new Headers(init.headers);
  if (typeof init.body === "string")
    headers.set("content-type", "application/json");
  let response: Response;
  try {
    response = await fetch(`/api/recruitment${path}`, {
      ...init,
      headers,
      signal,
      cache: "no-store",
    });
  } catch (cause) {
    if (cause instanceof Error && cause.name === "AbortError") throw cause;
    notify(path,init,false);
    throw new ApiError(
      "Connection lost. Check that the local stack is running and retry.",
      503,
      "CONNECTION_LOST",
    );
  }
  let payload;
  try {
    payload = response.status === 204 ? undefined : await response.json();
  } catch {
    throw new ApiError(
      "The service returned an incomplete response. Retry shortly.",
      response.status >= 400 ? response.status : 502,
      "INVALID_RESPONSE",
    );
  }
  if (response.status === 401 && payload?.error?.code === "UNAUTHENTICATED")
    redirectToLogin();
  notify(path,init,response.ok);
  if (!response.ok)
    throw new ApiError(
      payload?.error?.message ?? "The request could not be completed.",
      response.status,
      payload?.error?.code ?? "REQUEST_FAILED",
    );
  return { data: payload as T, status: response.status };
}

export const tenantPath = (id: string) => `/tenants/${encodeURIComponent(id)}`;
export const recruitmentQueryKey = (userId: string, base: string | null, path: string) =>
  ["recruitment", userId, base, path] as const;
// shortcut: reads the stored 12h/24h choice on each call, so open views update on their next render; move to a hook if they must update at once.
export const displayTime = (value: string) =>
  formatDateTime(value, readStoredTimeFormatPreference() ?? "ampm");
