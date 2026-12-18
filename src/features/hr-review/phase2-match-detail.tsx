"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { ErrorNotice, PageIntro, useResource } from "@/features/dashboard/ui";
import { DocumentStatus } from "@/features/bulk-intake/document-status";
import { CandidateDetailsEditor } from "@/features/bulk-intake/candidate-details";
import { EvidenceLink, EvidenceViewer } from "@/features/bulk-intake/evidence-viewer";
import { BackLink } from "@/features/bulk-intake/list-controls";
import { DocumentDetailSkeleton } from "@/features/bulk-intake/loading-skeletons";
import type { Citation, CVDetails } from "@/features/bulk-intake/types";
import { activeRuns, matchQueue, workspacePath } from "@/features/bulk-intake/workspace";
import { DecisionForm } from "./phase2-decision-form";
import { percent, type Match } from "./phase2-match-queue";

const card = "min-w-0 space-y-3 rounded-xl border bg-card p-5";

type SourceSelection = {
  match: string;
} & ({ citation: Citation } | { page: number });

export function MatchDetail({ cv, jd }: { cv: string; jd: string }) {
  const { t } = useTranslation("dashboard");
  const router = useRouter();
  const path = "/phase2/matches/" + cv + "/" + jd;
  const match = useResource<Match>(path, {
    poll: (item) => item?.status === "needs_review" || item?.status === "queued",
  });
  const resume = useResource<CVDetails>("/phase2/cvs/" + cv, {
    enabled: Boolean(match.data),
    poll: (item) => Boolean(item?.match_run && activeRuns.has(item.match_run.status)),
  });
  const [selected, setSelected] = useState<SourceSelection>();
  const item = match.data;
  const needsEvidence = item?.status === "needs_review" && item.score === null;
  const context = item?.evidence.find((value) => value.kind === "retrieval");
  const gaps = item?.evidence.find((value) => value.kind === "gaps");
  const citations = item?.evidence.filter((value): value is Citation => "quote" in value) ?? [];
  const matchKey = path + "/" + item?.status;
  const selection = selected?.match === matchKey ? selected : undefined;
  const citation = selection ? "citation" in selection ? selection.citation : undefined : citations[0];
  const page = selection && "page" in selection ? selection.page : citation?.page ?? 1;

  function showCitation(citation: Citation) {
    if (!item) return;
    setSelected({ citation, match: matchKey });
    document.getElementById("source-evidence")?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }
  return <section className="space-y-5">
    <BackLink fallback={needsEvidence ? matchQueue(undefined, cv, "uncertain") : matchQueue()} label="Back to matches" />
    {match.error && <ErrorNotice error={match.error} retrying={match.isFetching} retry={() => void match.refetch()} />}
    {match.isPending && <DocumentDetailSkeleton label="Loading match" />}
    {item && <>
      <PageIntro title={item.full_name ?? "Candidate"} description={item.title}
        actions={<DocumentStatus status={item.decision ?? (needsEvidence ? "missing_details" : item.actionable ? "needs_review" : item.status)} />} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label="Final grade" value={item.score !== null ? percent(item.score) : "Details needed"} />
        <Metric label="Role alignment" value={context ? context.role_percent + "%" : "Unavailable"} />
        <Metric label="Documented total experience" value={context ? context.total_months + " months" : "Unavailable"} />
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="space-y-4">
          {needsEvidence && item.active && resume.data && <CandidateDetailsEditor file={resume.data}
            job={{ id: jd, title: item.title }} issues={[
              ...(item.evidence_review?.experience_checks.map(check => `${check.kind === "relevant" ? "Relevant" : "Total"} experience — ${check.documented_months} documented months, ${check.accepted_months} needed`) ?? []),
              ...(context?.role === "uncertain" ? ["Relevant work responsibilities or project details needed"] : []),
              ...(context?.experience === "uncertain" && !item.evidence_review?.experience_checks.length ? ["Work experience needs confirmation"] : []),
            ]} onSaved={revision => router.replace(matchQueue(undefined, revision))}
            onDiscarded={() => router.replace(workspacePath + "/archive")} />}
          {needsEvidence && item.opening_id && <Button size="sm" variant="outline"
            render={<Link href={workspacePath + "/jds/" + item.opening_id} />}>Open job requirements</Button>}
          {item.actionable && <DecisionForm path={path} refresh={match.refetch} title={item.title} />}
          {item.decision === "accept" && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-4 text-sm">
            <p>{item.decision_source === "manual_review"
              ? t("phase2.manuallyShortlisted", { title: item.title })
              : `HR accepted this match for ${item.title}.`}</p>
            <Button size="sm" variant="outline" render={<Link href={workspacePath + "/cvs/" + cv} />}>Open accepted CV</Button>
          </div>}
          {item.reason && <section className={card}><h2 className="font-semibold">Grade rationale</h2>
            <p className="whitespace-pre-wrap text-sm">{item.reason}</p>
            {item.model_id && <p className="text-xs text-muted-foreground">{item.model_id}{item.rubric_version ? " · " + item.rubric_version : ""}</p>}
          </section>}
          {context && <section className={card}>
            <h2 className="font-semibold">Eligibility and project evidence</h2>
            <div className="space-y-1"><h3 className="text-sm font-medium">Role alignment</h3>
              <p className="text-sm text-muted-foreground">{context.role_reason}</p></div>
            <div className="space-y-1"><h3 className="text-sm font-medium">Experience check</h3>
              <p className="text-sm text-muted-foreground">Total {context.total_months} months · JD minimum {context.minimum_months ?? "—"}</p>
              <p className="text-sm text-muted-foreground">Relevant {context.relevant_months} months · JD minimum {context.required_relevant_months ?? "—"}</p>
              <p className="text-xs text-muted-foreground">JD minimums allow a six-month tolerance.</p>
            </div>
            {context.project_reason && <div className="space-y-1"><h3 className="text-sm font-medium">Project depth{context.project_depth ? " · " + context.project_depth : ""}</h3>
              <p className="text-sm text-muted-foreground">{context.project_reason}</p></div>}
          </section>}
          {!!gaps?.items.length && item.active && !item.decision && resume.data && <CandidateDetailsEditor file={resume.data}
            job={{ id: jd, title: item.title }} issues={gaps.items} onSaved={revision => router.replace(matchQueue(undefined, revision))} />}
          {!!gaps?.items.length && (!item.active || item.decision || !resume.data) && <section className={card}><h2 className="font-semibold">Missing qualifications</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{gaps.items.map((gap, index) => <li key={index}>{gap}</li>)}</ul>
          </section>}
          {item.manual_accept_available && <DecisionForm path={path} refresh={match.refetch} title={item.title} manualReview />}
          {!!citations.length && <section className={card}>
            <h2 className="font-semibold">Citations</h2>
            {citations.map((source, index) => <EvidenceLink key={index} citation={source} onSelect={() => showCitation(source)} />)}
          </section>}
        </div>
        <EvidenceViewer file={item.cv_file_id ?? resume.data?.id ?? null}
          count={resume.data?.page_count ?? 0}
          page={page} citation={citation} onPage={(page) => setSelected({ page, match: matchKey })}
          loadingSource={resume.isPending} magnify title={needsEvidence ? "Candidate CV" : undefined} />
      </div>
    </>}
  </section>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border bg-card px-5 py-4">
    <p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
  </div>;
}
