import "server-only";
import { cache } from "react";
import { getSession } from "@/lib/auth/session";
import { forwardRecruitmentRequest } from "@/lib/recruitment/proxy";
import type { Identity } from "@/features/recruitment/types";

type WebSession = NonNullable<Awaited<ReturnType<typeof getSession>>>;
function identityForUser(identity: Identity, userId: string): Identity | undefined {
  return identity.user_id === userId ? {
    user_id: identity.user_id,
    memberships: identity.memberships.map(({ tenant_id, name, role }) => ({ tenant_id, name, role })),
    invites: identity.invites.map(({ id, name, role }) => ({ id, name, role })),
  } : undefined;
}

async function readIdentity(session: WebSession): Promise<Identity | undefined> {
  const origin = new URL(process.env.APP_BASE_URL ?? "http://localhost:3100").origin;
  const response = await forwardRecruitmentRequest(
    new Request(`${origin}/api/recruitment/me`), ["me"],
    { token: session.session.token, baseURL: process.env.RECRUITMENT_API_BASE_URL, origin },
  );
  return response.ok ? identityForUser(await response.json() as Identity, session.user.id) : undefined;
}

// The identity read is shared only within this server render.
export const getInitialRecruitmentIdentity = cache(async (): Promise<Identity | undefined> => {
  const session = await getSession();
  return session ? readIdentity(session) : undefined;
});

export async function recruitmentRequest(
  request: Request,
  segments: string[],
): Promise<Response> {
  let session: Awaited<ReturnType<typeof getSession>>;
  try {
    session = await getSession();
  } catch {
    return Response.json(
      {
        error: {
          code: "AUTH_UNAVAILABLE",
          message: "Authentication is temporarily unavailable. Retry shortly.",
        },
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  return forwardRecruitmentRequest(request, segments, {
    token: session?.session.token ?? null,
    baseURL: process.env.RECRUITMENT_API_BASE_URL,
    origin: new URL(process.env.APP_BASE_URL ?? "http://localhost:3100").origin,
  });
}

export async function getRecruitmentIdentity(
  request: Request,
): Promise<Response> {
  return recruitmentRequest(request, ["me"]);
}
