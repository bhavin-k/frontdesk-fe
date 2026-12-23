"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useBusiness } from "@/features/dashboard/business-context";
import { ApiError, recruitmentQueryKey } from "@/features/recruitment/api";
import { ErrorNotice, useResource } from "@/features/dashboard/ui";
import { cn } from "@/lib/utils";
import type { IncomingEmail, MatchRun, WorkspaceSummary } from "./types";

export const workspacePath = "/dashboard/document-intake";
const summaryPath = "/phase2/summary";
const activePollMs = 3000;
const idlePollMs = 15000;
const notificationWindowMs = 120_000;
export const activeRuns = new Set(["queued", "retrying", "searching", "matching", "grading"]);

export function matchQueue(jd?: string, cv?: string, mode?: "history" | "uncertain", run?: string) {
  const params = new URLSearchParams();
  if (jd) params.set("jd", jd);
  if (cv) params.set("cv", cv);
  if (mode) params.set("mode", mode);
  if (run) params.set("run", run);
  return "/dashboard/review" + (params.size ? "?" + params.toString() : "");
}

function oppositeDocuments(run: MatchRun, count: number) {
  const label = run.kind === "cv" ? "JD" : "CV";
  return `${count} ${count === 1 ? label : label + "s"}`;
}

export function matchRunLink(run: MatchRun) {
  const mode = run.status !== "complete" || run.ready ? undefined
    : run.uncertain && !run.matched ? "uncertain" : "history";
  const runId = run.rematch && !isEmptyRematch(run) ? run.id : undefined;
  return run.kind === "cv" ? matchQueue(undefined, run.revision_id, mode, runId)
    : matchQueue(run.revision_id, undefined, mode);
}

export function isEmptyRematch(run: MatchRun): boolean {
  return run.rematch === true && run.status === "complete" && run.finalists === 0 && run.uncertain === 0;
}

export function matchRunResult(run: MatchRun) {
  if (run.status !== "complete" || run.checked == null || run.matched == null) return undefined;
  if (run.matched) return `Matched with ${oppositeDocuments(run, run.matched)}${run.rematch ? " this run" : ""}`;
  if (run.failed) return "Matching finished with grading errors";
  if (run.uncertain) return "No confirmed match yet";
  return run.rematch ? "No new matches found" : "No match found";
}

export function usePhase2Summary(poll = false) {
  const { business } = useBusiness();
  return useResource<WorkspaceSummary>(summaryPath, {
    enabled: Boolean(business && business.role !== "viewer"),
    staleTime: 15_000,
    poll: (summary) => poll && summary
      ? summary.runs.some((run) => activeRuns.has(run.status)) ? activePollMs : idlePollMs
      : false,
  });
}

export function useEmailApplications() {
  const { business } = useBusiness();
  return useResource<{ items: IncomingEmail[] }>("/phase2/email-intake", {
    enabled: Boolean(business && business.role !== "viewer"),
    poll: idlePollMs,
    staleTime: idlePollMs,
  });
}

export function useRefreshPhase2() {
  const { base, userId } = useBusiness();
  const client = useQueryClient();
  return (path = "/phase2") => {
    const [domain, user, tenant] = recruitmentQueryKey(userId, base, summaryPath);
    void client.invalidateQueries({
      predicate: ({ queryKey }) => queryKey[0] === domain && queryKey[1] === user
        && queryKey[2] === tenant && typeof queryKey[3] === "string"
        && queryKey[3].startsWith(path),
    });
  };
}

export function MatchNotifications() {
  const { t } = useTranslation("dashboard");
  const { business } = useBusiness();
  const summary = usePhase2Summary(true);
  const incoming = useEmailApplications();
  const router = useRouter();
  const tenant = business?.tenant_id;

  useEffect(() => {
    if (!tenant || !summary.data) return;
    for (const run of summary.data.runs) {
      const completed = run.status === "complete";
      if (run.checked == null) continue;
      if (!completed && (!run.checked || !["matching", "grading"].includes(run.status))) continue;
      const startedKey = `phase2-run:${tenant}:${run.id}`;
      const key = completed ? startedKey + ":complete" : startedKey;
      if (sessionStorage.getItem(key)) continue;
      if (completed && !sessionStorage.getItem(startedKey) &&
        Date.now() - Date.parse(run.completed_at ?? run.started_at ?? run.created_at) > notificationWindowMs) continue;
      const message = completed
        ? matchRunResult(run)
        : `Matching started with ${oppositeDocuments(run, run.checked)}`;
      if (!message) continue;
      sessionStorage.setItem(key, "seen");
      toast.info(message, {
        id: key,
        description: completed ? `${run.title} · ${oppositeDocuments(run, run.checked)} checked` : run.title,
        action: {
          label: isEmptyRematch(run) ? t("phase2.viewSavedMatches") : "View results",
          onClick: () => router.push(matchRunLink(run)),
        },
      });
    }
  }, [router, summary.data, t, tenant]);
  useEffect(() => {
    if (!tenant || !incoming.data) return;
    for (const email of incoming.data.items) {
      if (Date.now() - Date.parse(email.received_at) > notificationWindowMs) continue;
      const key = `email-intake:${tenant}:${email.id}`;
      if (sessionStorage.getItem(key)) continue;
      const title = email.intent === "application"
        ? email.batch_id ? "New CV received by email" : "New email application"
        : "Email application needs attention";
      sessionStorage.setItem(key, "seen");
      toast.info(title, {
        id: key,
        description: email.subject || email.from_address,
        action: {
          label: email.batch_id ? "View batch" : "View email applications",
          onClick: () => router.push(email.batch_id ? workspacePath + "/" + email.batch_id : workspacePath),
        },
      });
    }
  }, [incoming.data, router, tenant]);
  return null;
}

export function Workspace({ children }: { children: ReactNode }) {
  const { business } = useBusiness();
  const summary = usePhase2Summary();
  if (business?.role === "viewer" || (
    summary.error instanceof ApiError && (
      summary.error.code === "PHASE2_DISABLED" || summary.error.status === 403
    )
  )) {
    return <ErrorNotice error={new Error("Bulk Match is unavailable for this workspace.")} />;
  }
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6">
      <div key={business?.tenant_id}>{children}</div>
    </div>
  );
}

export function RunStatus({ run, showTitle = true }: { run: MatchRun; showTitle?: boolean }) {
  const { t } = useTranslation("dashboard");
  const noNewResults = isEmptyRematch(run);
  const statuses: Record<string, string> = {
    queued: "Matching queued",
    retrying: "Matching will retry",
    searching: run.kind === "cv" ? "Finding active JDs" : "Finding searchable CVs",
    matching: run.kind === "cv" ? "Checking retrieved JDs" : "Checking retrieved CVs",
    grading: "Grading finalists",
    complete: "Matching complete",
    failed: "Matching failed",
    cancelled: "Matching cancelled",
  };
  const status = matchRunResult(run) ?? statuses[run.status] ?? run.status;
  return (
    <div className="space-y-2 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          {showTitle && <p className="font-semibold">{run.title}</p>}
          <strong aria-live="polite" className={cn("flex items-center gap-2 text-sm", showTitle && "font-medium text-muted-foreground")}>
            {activeRuns.has(run.status) && <LoaderCircle size={14} className="motion-safe:animate-spin" aria-hidden="true" />}
            {status}
          </strong>
        </div>
        <Link className="text-sm font-medium text-primary hover:underline" href={matchRunLink(run)}>
          {noNewResults ? t("phase2.viewSavedMatches") : "View results"}
        </Link>
      </div>
      <p className="text-sm text-muted-foreground">
        {run.checked === null ? (activeRuns.has(run.status) ? "Waiting for retrieval." : "Retrieval count unavailable.")
          : `${oppositeDocuments(run, run.checked)} checked`}
        {!noNewResults && run.graded !== null ? ` · ${run.graded} of ${run.finalists ?? 0} graded` : ""}
        {!noNewResults && run.ready !== null ? ` · ${run.ready} ready for HR` : ""}
        {run.uncertain ? ` · ${run.uncertain} need evidence review` : ""}
        {run.failed ? ` · ${run.failed} grades failed` : ""}
      </p>
      {run.last_error_code && activeRuns.has(run.status) && (
        <p className="text-sm text-muted-foreground">The worker will retry this run.</p>
      )}
    </div>
  );
}
