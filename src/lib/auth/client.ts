"use client";

import { useQuery } from "@tanstack/react-query";

async function request(path: string, body?: unknown) {
  const response = await fetch("/api/auth/" + path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const payload = await response.json();
  return response.ok ? { data: payload, error: null } :
    { error: { status: response.status, code: payload.error?.code, message: payload.error?.message } };
}

export const authClient = {
  signIn: {
    email: (input: { email: string; password: string }) => request("login", input),
  },
  signUp: {
    email: (input: { email: string; password: string; name: string }) => request("signup", input),
  },
  signOut: () => request("logout"),
  useSession: () => useQuery<{ user: { name: string } }>({
    queryKey: ["frontdesk-auth-profile"],
    queryFn: async () => {
      const response = await fetch("/api/me", { cache: "no-store" });
      if (!response.ok) throw new Error("Sign in to continue.");
      return response.json();
    },
    retry: false,
  }),
};
