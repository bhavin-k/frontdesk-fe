"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/features/recruitment/api";
import { useBusiness } from "@/features/dashboard/business-context";

export function useWorkspaceAction() {
  const { base, business } = useBusiness();
  const query = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const inFlight = useRef(false);
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const canWrite = !!business && business.role !== "viewer";
  async function run(
    path: string,
    method: "POST" | "PATCH" | "DELETE",
    payload?: unknown,
  ) {
    if (!base || inFlight.current) return false;
    const fingerprint = JSON.stringify([base, path, method, payload]);
    if (attempt.current?.fingerprint !== fingerprint)
      attempt.current = { fingerprint, key: crypto.randomUUID() };
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      await api(`${base}${path}`, {
        method,
        body: payload === undefined ? undefined : JSON.stringify(payload),
        headers: { "Idempotency-Key": attempt.current.key },
      });
      attempt.current = null;
      await query.invalidateQueries({ queryKey: ["recruitment"] });
      await query.invalidateQueries({ queryKey: ["identity"] });
      return true;
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause
          : new Error("The change could not be saved."),
      );
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  return { run, busy, error, canWrite, role: business?.role };
}
