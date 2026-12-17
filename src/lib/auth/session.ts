import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import { ACCESS_COOKIE, backendAuth } from "./server";

export type User = { id: string; name: string; email: string; emailVerified: boolean; googleLinked: boolean };

export const getSession = cache(async () => {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return null;
  const response = await backendAuth("sessions/current", "GET", undefined, token);
  if (response.status === 401) return null;
  if (!response.ok) throw new Error("Authentication is temporarily unavailable.");
  return { user: await response.json() as User, session: { token } };
});

export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}
