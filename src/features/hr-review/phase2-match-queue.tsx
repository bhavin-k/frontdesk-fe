"use client";

import Link from "next/link";
import { ArrowUpRight, ClipboardCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useBusiness } from "@/features/dashboard/business-context";
import { EmptyState, ErrorNotice, PageIntro, useResource } from "@/features/dashboard/ui";
import { displayTime } from "@/features/recruitment/api";
import { DocumentStatus } from "@/features/bulk-intake/document-status";
import { Pagination, SelectFilter, useListControls, withReturn } from "@/features/bulk-intake/list-controls";
import { ResultRowsSkeleton } from "@/features/bulk-intake/loading-skeletons";
import { scoreBands, type Citation, type Paged } from "@/features/bulk-intake/types";
import { activeRuns, isEmptyRematch, matchQueue, RunStatus, usePhase2Summary, workspacePath } from "@/features/bulk-intake/workspace";
type EvidenceReview = {
  experience_checks: { kind: "total" | "relevant"; documented_months: number; required_months: number; accepted_months: number }[];
};

type Eligibility = {
  kind: "retrieval";
  role?: string;
  experience?: string;
  role_percent: number;
  role_reason: string;
  total_months: number;
  relevant_months: number;
  minimum_months: number | null;
  required_relevant_months: number | null;
  project_depth?: string;
  project_reason?: string;
};
type Gaps = { kind: "gaps"; items: string[] };

export type Match = {
  resume_revision_id: string;
  job_revision_id: string;
  opening_id?: string;
  active?: boolean;
  full_name: string | null;
  title: string;
  score: string | number | null;
  status: string;
  reason: string | null;
  evidence: (Eligibility | (Citation & { kind?: undefined }) | Gaps)[];
  model_id: string | null;
  rubric_version: string | null;
  created_at: string;
  scored_at: string | null;
  cv_file_id: string | null;
  jd_file_id?: string | null;
  evidence_review?: EvidenceReview;
  decision: "accept" | "reject" | null;
  decision_source?: "queue" | "manual_review" | null;
  actionable?: boolean;
  manual_accept_available?: boolean;
};

export function percent(score: string | number) {
  return Number(score).toFixed(2) + "%";
}

const modes = [["pending", "CV matches"], ["uncertain", "Missing details"], ["history", "History"]] as const;

export function Phase2MatchQueue() {
  const { business } = useBusiness();
  const summary = usePhase2Summary(true);
  if (!business || business.role === "viewer") return null;
  if (summary.isPending) return (
    <div role="status" aria-label="Loading match summary" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-5">
      <div className="space-y-2">
        <Skeleton className="h-5 w-32 motion-reduce:animate-none" />
        <Skeleton className="h-4 w-36 motion-reduce:animate-none" />
      </div>
      <Skeleton className="h-10 w-36 motion-reduce:animate-none" />
    </div>
  );
  if (!summary.data) return null;
  return <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-5">
    <div>
      <h2 className="font-semibold">CV–JD matches</h2>
      <p className="text-sm text-muted-foreground">{summary.data.ready_for_hr} ready for HR review</p>
    </div>
    <Button variant="outline" render={<Link href={matchQueue()} />}>Open match queue</Button>
  </section>;
}

export function MatchQueuePage() {
  const { t } = useTranslation("dashboard");
  const controls = useListControls();
  const summary = usePhase2Summary();
  const jd = controls.params.get("jd");
  const cv = controls.params.get("cv");
  const runId = controls.params.get("run");
  const scoreBand = scoreBands.find(([value]) => value === controls.params.get("score_band"));
  const selectedRun = summary.data?.runs.find((run) => run.id === runId);
  const showSaved = selectedRun?.kind === "cv" && selectedRun.revision_id === cv && isEmptyRematch(selectedRun);
  const defaultMode = showSaved || scoreBand ? "history" : "pending";
  const mode = controls.params.get("mode") || defaultMode;
  const query = controls.query("score:desc");
  query.set("mode", mode);
  if (jd) query.set("jd", jd);
  if (cv) query.set("cv", cv);
  if (runId && !showSaved) query.set("run", runId);
  if (mode === "history" && scoreBand) query.set("score_band", scoreBand[0]);
  const queue = useResource<Paged<Match>>("/phase2/matches?" + query, {
    enabled: !runId || !summary.isPending,
    poll: mode === "pending" || mode === "uncertain" || Boolean(cv || jd),
  });
  const runs = summary.data?.runs.filter((run) => runId ? run.id === runId : cv || jd
    ? run.kind === "cv" ? run.revision_id === cv : run.revision_id === jd
    : activeRuns.has(run.status));
  const viewDescription = mode === "history"
    ? scoreBand ? "Showing each CV's highest current match in the selected score range." : t("phase2.scoreHistoryHint")
    : mode === "uncertain"
      ? "Provide any missing information you know so Frontdesk can match again."
      : "Active pairs with a final grade above the review cutoff that are awaiting an HR decision.";
  return <section className="space-y-5">
    <PageIntro title="CV–JD matches" description={summary.data
      ? "Final grades above " + percent(summary.data.review_threshold) + " enter HR review after the eligibility checks."
      : "Review grades, eligibility checks, and cited CV evidence."}
      actions={(jd || cv || runId) && <Button variant="outline"
        render={<Link href={runId ? matchQueue(jd ?? undefined, cv ?? undefined, "history") : matchQueue()} />}>
        {runId ? t("phase2.viewAllDocumentMatches") : "Clear revision filter"}
      </Button>} />
    {!!runs?.length && <div className="grid gap-3 xl:grid-cols-2">{runs.map((run) => <RunStatus key={run.id} run={run} />)}</div>}
    <div className="overflow-hidden rounded-xl border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Match queue views">
          {modes.map(([value, label]) => <Button key={value} size="sm" variant={mode === value ? "default" : "outline"}
            aria-pressed={mode === value} onClick={() => controls.change({ mode: value, ...(value !== "history" ? { score_band: "" } : {}) })}>
            {label}{value === "pending" && !jd && !cv && summary.data && <span>{summary.data.ready_for_hr}</span>}
          </Button>)}
        </div>
        <SelectFilter label="Sort by" value={controls.params.get("order") ?? "score:desc"}
          onChange={(order) => controls.change({ order })}>
          <option value="score:desc">Highest score</option><option value="score:asc">Lowest score</option>
          <option value="date:desc">Most recent</option><option value="date:asc">Oldest first</option>
        </SelectFilter>
      </div>
      <p className="px-4 pb-3 text-sm text-muted-foreground">{viewDescription}</p>
      {mode === "history" && <div className="flex flex-wrap items-center gap-2 px-4 pb-3">
        <SelectFilter label="Score range" value={scoreBand?.[0] ?? ""} onChange={value => controls.change({ score_band: value, mode: "history" })}>
          <option value="">All scores</option>
          {scoreBands.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </SelectFilter>
        {scoreBand && <Button size="sm" variant="ghost" onClick={() => controls.change({ score_band: "" })}>Clear score range</Button>}
      </div>}
      {mode === "uncertain" && <div className="px-4 pb-3"><Button size="sm" variant="outline" render={<Link href="/dashboard/candidates?needs_details=true" />}>CVs with missing contact or experience</Button></div>}
      {queue.error && <div className="p-4"><ErrorNotice error={queue.error} retrying={queue.isFetching} retry={() => void queue.refetch()} /></div>}
      {queue.isPending && <ResultRowsSkeleton label="Loading matches" columns={5} />}
      {queue.data && (queue.data.items.length ? <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-y bg-muted/40 text-xs text-muted-foreground"><tr>
            <th scope="col" className="px-4 py-3">Candidate / JD</th>
            <th scope="col" className="px-4 py-3">Final grade</th>
            <th scope="col" className="px-4 py-3">Role alignment</th>
            <th scope="col" className="px-4 py-3">Status</th>
            <th scope="col" className="px-4 py-3">Updated</th>
          </tr></thead>
          <tbody className="divide-y">{queue.data.items.map((match) => {
            const context = match.evidence.find((item) => item.kind === "retrieval");
            const date = match.scored_at ?? match.created_at;
            const detail = workspacePath + "/matches/" + match.resume_revision_id + "/" + match.job_revision_id;
            const detailHref = withReturn(detail, controls.here);
            return <tr key={match.resume_revision_id + match.job_revision_id} className="hover:bg-muted/30">
              <td className="min-w-44 px-4 py-3">
                {mode === "uncertain"
                  ? <Link className="font-medium hover:underline" href={detailHref}>{match.full_name ?? "Candidate"}</Link>
                  : <Link className="inline-flex items-center gap-1.5 font-medium hover:underline" href={detailHref}>
                    {match.full_name ?? "Candidate"} <ArrowUpRight size={14} className="shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>}
                <p className="text-xs text-muted-foreground">{match.title}</p>
              </td>
              <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums">{match.score !== null ? percent(match.score) : "—"}</td>
              <td className="px-4 py-3 tabular-nums">{context ? context.role_percent + "%" : "—"}</td>
              <td className="space-y-1 px-4 py-3">
                <DocumentStatus status={match.decision ?? (mode === "pending" ? "needs_review" : mode === "uncertain" ? "missing_details" : match.status)} />
                {mode === "uncertain" && <Link className="block text-xs font-medium text-primary hover:underline" href={detailHref}
                  aria-label={t("phase2.evidenceReviewPair", { candidate: match.full_name ?? "Candidate", title: match.title })}>
                  {context?.experience === "uncertain" ? "Add experience" : "Add details"}
                </Link>}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-muted-foreground"><time dateTime={date}>{displayTime(date)}</time></td>
            </tr>;
          })}</tbody>
        </table>
      </div> : <EmptyState title="No matches in this view" icon={<ClipboardCheck />}
        description={mode === "pending" ? "Eligible graded pairs will appear here when matching finishes." : "Matching results will appear here when available."} />)}
      {queue.data && <Pagination page={controls.page} size={controls.size} total={queue.data.total}
        onPage={(page) => controls.change({ page: String(page) })} />}
    </div>
  </section>;
}
