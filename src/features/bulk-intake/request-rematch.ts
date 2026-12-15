import { api } from "@/features/recruitment/api";

export function requestCVRematch(base: string, revision: string): Promise<unknown> {
  return api(base + "/phase2/cvs/" + revision + "/rematch", {
    method: "POST",
    body: JSON.stringify({ request_id: crypto.randomUUID() }),
  });
}
