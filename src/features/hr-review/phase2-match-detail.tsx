"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { ErrorNotice, PageIntro, useResource } from "@/features/dashboard/ui";
import { DocumentStatus } from "@/features/bulk-intake/document-status";
import { EvidenceLink, EvidenceViewer } from "@/features/bulk-intake/evidence-viewer";
import { BackLink } from "@/features/bulk-intake/list-controls";
import { DocumentDetailSkeleton } from "@/features/bulk-intake/loading-skeletons";
import type { Citation, CVDetails } from "@/features/bulk-intake/types";
import { matchQueue, workspacePath } from "@/features/bulk-intake/workspace";
import { DecisionForm } from "./phase2-decision-form";
import { percent, type Match } from "./phase2-match-queue";

const card = "min-w-0 space-y-3 rounded-xl border bg-card p-5";

export function MatchDetail({ cv, jd }: { cv: string; jd: string }) {
  const { t } = useTranslation("dashboard");
  const path = "/phase2/matches/" + cv + "/" + jd;
  const match = useResource<Match>(path);
  const resume = useResource<CVDetails>("/phase2/cvs/" + cv, { enabled: Boolean(match.data) });
  const [selected, setSelected] = useState<Citation>();
  const [manualPage, setManualPage] = useState<number>();
  const item = match.data;
  const context = item?.evidence.find((value) => value.kind === "retrieval");
  const gaps = item?.evidence.find((value) => value.kind === "gaps");
  const citations = item?.evidence.filter((value): value is Citation => "quote" in value) ?? [];
  const citation = manualPage ? undefined : selected ?? citations[0];
  const page = manualPage ?? citation?.page ?? 1;
  return <section className="space-y-5">
    <BackLink fallback={matchQueue()} label="Back to matches" />
    {match.error && <ErrorNotice error={match.error} retrying={match.isFetching} retry={() => void match.refetch()} />}
    {match.isPending && <DocumentDetailSkeleton label="Loading match" />}
    {item && <>
      <PageIntro title={item.full_name ?? "Candidate"} description={item.title}
        actions={<DocumentStatus status={item.decision ?? (item.actionable ? "needs_review" : item.status)} />} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label="Final grade" value={item.score !== null ? percent(item.score) : "Pending evidence"} />
        <Metric label="Role alignment" value={context ? context.role_percent + "%" : "Unavailable"} />
        <Metric label="Documented experience" value={context ? context.total_months + " months" : "Unavailable"} />
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="space-y-4">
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
          {!!gaps?.items.length && <section className={card}><h2 className="font-semibold">Evidence gaps</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{gaps.items.map((gap, index) => <li key={index}>{gap}</li>)}</ul>
          </section>}
          {item.manual_accept_available && <DecisionForm path={path} refresh={match.refetch} title={item.title} manualReview />}
          {!!citations.length && <section className={card}>
            <h2 className="font-semibold">Citations</h2>
            {citations.map((source, index) => <EvidenceLink key={index} citation={source} onSelect={() => {
              setSelected(source);
              setManualPage(undefined);
              document.getElementById("source-evidence")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
            }} />)}
          </section>}
        </div>
        <EvidenceViewer file={resume.data?.id ?? null} count={resume.data?.page_count ?? 0}
          page={page} citation={citation} onPage={setManualPage} loadingSource={resume.isPending} />
      </div>
    </>}
  </section>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border bg-card px-5 py-4">
    <p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
  </div>;
}
