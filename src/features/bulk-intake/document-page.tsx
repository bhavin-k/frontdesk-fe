"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { ErrorNotice, PageIntro, useResource } from "@/features/dashboard/ui";
import { intlLocale } from "@/lib/locale";
import { DocumentActions } from "./document-actions";
import { activeFiles, DocumentStatus } from "./document-status";
import { EvidenceLink, EvidenceViewer } from "./evidence-viewer";
import { IdentityForm, JDForm } from "./document-forms";
import { BackLink } from "./list-controls";
import { DocumentDetailSkeleton } from "./loading-skeletons";
import type { Citation, CVDetails, DocumentFacts, FileDetails, JobDetails } from "./types";
import { activeRuns, matchQueue, RunStatus, workspacePath } from "./workspace";

const layout = "grid items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]";
const section = "space-y-4 rounded-xl border bg-card p-5";

const publicationInProgress = new Set(["queued", "leased"]);
const employmentMonth = new Intl.DateTimeFormat(intlLocale(), {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function formatEmploymentMonth(month: string | null, unavailable: string): string {
  if (!month || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return unavailable;
  return employmentMonth.format(new Date(month + "-01T00:00:00Z"));
}

export function JobPage({ opening }: { opening: string }) {
  const { t } = useTranslation("dashboard");
  const [page, setPage] = useState(1);
  const job = useResource<JobDetails>("/phase2/jds/" + opening, {
    poll: (data) => data && (publicationInProgress.has(data.publication_job?.status ?? "")
      || (data.opening_form?.has_attachment && !data.file_id && !data.published)
      || data.match_run && activeRuns.has(data.match_run.status)) ? 3000 : false,
  });
  const current = job.data;
  const publication = current?.publication_job;
  const publishing = publicationInProgress.has(publication?.status ?? "");
  return <div className="space-y-4">
    <BackLink fallback="/dashboard/openings" label="Back to openings" />
    {job.error && <ErrorNotice error={job.error} retrying={job.isFetching} retry={() => void job.refetch()} />}
    {job.isPending && <DocumentDetailSkeleton label="Loading job description" />}
    {current && <>
      <PageIntro title={current.title} description="Job description"
        actions={<div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" render={<Link href={"/dashboard/pipeline?opening=" + current.id} />}>View pipeline</Button>
          <Button variant="outline" render={<Link href={"/dashboard/question-studio?opening=" + current.id} />}>Set up screening questions</Button>
          {!current.archived && <Button variant="outline" render={<Link href={workspacePath + "?kind=jd&opening=" + current.id} />}>Replace JD</Button>}
          <DocumentStatus status={current.archived ? "archived" : publishing ? "publishing" : current.published ? "published" : "draft"} />
          {!current.archived && <DocumentActions id={current.id} kind="jd" name={current.title} />}
        </div>} />
      {Boolean(current.conflicts?.length) && <div className="rounded-xl border border-amber-600/40 p-4 text-sm" role="status">
        <p className="font-semibold">Check the job requirements</p>
        {current.conflicts?.map((conflict) => <p key={conflict}>{conflict}</p>)}
      </div>}
      {current.match_run && <RunStatus run={current.match_run} showTitle={false} />}
      {publication?.status === "failed" && <p className="rounded-lg border bg-card p-3 text-sm" role="status">
        {publication.last_error_code
          ? t("phase2.codes." + publication.last_error_code, { defaultValue: "Indexing failed. Publish again to retry." })
          : "Indexing failed. Publish again to retry."}
      </p>}
      <div className={layout}>
        <div className="min-w-0 space-y-5">
          {!current.archived && <JDForm key={current.revision_id} job={current} indexing={publishing} reload={job.refetch} />}
          {current.additional_details && <section className={section}>
            <h2 className="font-semibold">Additional details</h2>
            <p className="whitespace-pre-wrap text-sm">{current.additional_details}</p>
          </section>}
          {current.opening_form && <section className={section}>
            <h2 className="font-semibold">Opening form</h2>
            <p className="whitespace-pre-wrap text-sm">{current.opening_form.description}</p>
          </section>}
          <FactItems facts={current.facts} />
        </div>
        <EvidenceViewer file={current.file_id} count={current.pages?.length ?? 0} page={page}
          savedPages={current.pages} onPage={setPage} />
      </div>
    </>}
  </div>;
}

function JobFileNotice({ file }: { file: FileDetails }) {
  const { t } = useTranslation("dashboard");
  return <p className="rounded-lg border bg-card p-3 text-sm" role="status">
    {t("phase2.codes." + file.code, { defaultValue: file.code ?? "" })}
  </p>;
}

export function IntakeFilePage({ id }: { id: string }) {
  const file = useResource<FileDetails>("/phase2/files/" + id, {
    poll: (data) => !!data && activeFiles.has(data.status),
  });
  const current = file.data;
  const back = current?.batch_id ? workspacePath + "/" + current.batch_id : workspacePath;
  return <div className="space-y-4">
    <BackLink fallback={back} label="Back to documents" />
    {file.error && <ErrorNotice error={file.error} retrying={file.isFetching} retry={() => void file.refetch()} />}
    {file.isPending && <DocumentDetailSkeleton />}
    {current && <>
      {current.kind === "cv" && current.facts ? <CVContent file={current} /> :
        <>
          <PageIntro title={current.name} description={current.kind === "jd" ? "Job description" : "Candidate CV"}
            actions={<div className="flex items-center gap-2">
              <DocumentStatus status={current.status} />
              {!current.opening_id && current.status !== "archived" &&
                <DocumentActions id={current.id} kind={current.kind} name={current.name} />}
            </div>} />
          {current.code && <JobFileNotice file={current} />}
          {current.opening_id && <Button render={<Link href={workspacePath + "/jds/" + current.opening_id} />}>Open JD review</Button>}
        </>}
    </>}
  </div>;
}

export function CandidateCVPage({ revision }: { revision: string }) {
  const cv = useResource<CVDetails>("/phase2/cvs/" + revision, {
    poll: (data) => data && (activeFiles.has(data.status ?? "") ||
      data.match_run && activeRuns.has(data.match_run.status)) ? 3000 : false,
  });
  return <div className="space-y-4">
    <BackLink fallback={workspacePath + "/cvs"} label="Back to candidate CVs" />
    {cv.error && <ErrorNotice error={cv.error} retrying={cv.isFetching} retry={() => void cv.refetch()} />}
    {cv.isPending && <DocumentDetailSkeleton label="Loading candidate CV" />}
    {cv.data && <CVContent file={cv.data} />}
  </div>;
}

function CVContent({ file }: { file: FileDetails | CVDetails }) {
  const { t } = useTranslation("dashboard");
  const [view, setView] = useState<{ page: number; citation?: Citation }>({ page: 1 });
  const facts = file.facts;
  if (!facts) return null;
  const experience = file.experience;
  const notes = "candidate_notes" in file ? file.candidate_notes : null;
  const documentedMonths = experience && (experience.months > 0 || !experience.dates_incomplete)
    ? t("phase2.documentedMonths", { count: experience.months })
    : t("phase2.experienceUnavailable");
  function select(citation: Citation) {
    setView({ page: citation.page, citation });
    document.getElementById("source-evidence")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  return <>
    <PageIntro title={facts.name || file.name || facts.title} description={facts.title}
      actions={<div className="flex flex-wrap items-center gap-2">
        {file.status && <DocumentStatus status={file.status} />}
        {"candidate_id" in file && <Button variant="outline" render={<Link href={"/dashboard/pipeline?candidate=" + file.candidate_id} />}>View applications</Button>}
        {file.revision_id && <Button variant="outline" render={<Link href={matchQueue(undefined, file.revision_id, "history")} />}>View matches</Button>}
        {file.id && file.status !== "archived" && <DocumentActions
          id={file.id} kind="cv" name={facts.name || file.name || facts.title}
          revision={file.revision_id} canRematch={Boolean(file.indexed && !activeFiles.has(file.status ?? "") &&
            !("match_run" in file && file.match_run && activeRuns.has(file.match_run.status)))}
        />}
      </div>} />
    {"match_run" in file && file.match_run && <RunStatus run={file.match_run} showTitle={false} />}
    <div className={layout}>
      <div className="min-w-0 space-y-5">
        {(file.status === "identity_review" || file.contact_needed) && file.id && <IdentityForm file={file} />}
        {"accepted" in file && !!file.accepted.length && <section className={section}>
          <h2 className="font-semibold">Shortlisted for</h2>
          <ul className="space-y-2">
            {file.accepted.map((job) => <li key={job.job_revision_id} className="flex flex-wrap items-center gap-2">
              <DocumentStatus status="accept" />
              <Link className="text-sm font-medium text-primary hover:underline"
                href={workspacePath + "/matches/" + file.revision_id + "/" + job.job_revision_id}>{job.title}</Link>
            </li>)}
          </ul>
        </section>}
        <section className={section}>
          <h2 className="font-semibold">Candidate details</h2>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border bg-muted/25 p-3 sm:col-span-2">
              <dt className="text-xs font-medium text-muted-foreground">{t("phase2.documentedExperience")}</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums">{documentedMonths}</dd>
              {experience?.dates_incomplete && <dd className="mt-1 text-xs text-muted-foreground">
                {t("phase2.employmentDatesIncomplete")}
              </dd>}
            </div>
            {[["Email", facts.email], ["Phone", file.phone_e164]].map(([label, value]) =>
              <div key={label} className="min-w-0 rounded-lg border bg-muted/25 p-3">
                <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
                <dd className="mt-1 break-words text-sm font-medium">{value || "Unavailable"}</dd>
              </div>)}
          </dl>
          {facts.summary && <p className="whitespace-pre-wrap text-sm">{facts.summary}</p>}
        </section>
        {!!facts.employment?.length && <section className={section}>
          <h2 className="font-semibold">{t("phase2.employmentHistory")}</h2>
          {facts.employment.map((entry, index) => <div key={index} className="space-y-2 rounded-lg border p-3 text-sm">
            <h3 className="font-medium">{entry.role} {entry.specialization && <span className="font-normal text-muted-foreground">· {entry.specialization}</span>}</h3>
            <p className="text-xs text-muted-foreground">
              {formatEmploymentMonth(entry.start_month, t("phase2.employmentStartUnavailable"))}
              {" – "}
              {entry.current ? t("phase2.employmentPresent")
                : formatEmploymentMonth(entry.end_month, t("phase2.employmentEndUnavailable"))}
            </p>
            {!!entry.responsibilities.length && <p>{entry.responsibilities.join(" · ")}</p>}
            <EvidenceLink citation={entry.evidence} onSelect={() => select(entry.evidence)} />
          </div>)}
        </section>}
        {notes && <section className={section}>
          <h2 className="font-semibold">Candidate notes</h2>
          <p className="whitespace-pre-wrap text-sm">{notes}</p>
        </section>}
        <FactItems facts={facts} />
        {!!facts.projects?.length && <section className={section}>
          <h2 className="font-semibold">Project evidence</h2>
          {facts.projects.map((entry, index) => <div key={index} className="space-y-2 rounded-lg border p-3 text-sm">
            <h3 className="font-medium">{entry.name}</h3>
            <p>{entry.contribution}</p><p className="text-muted-foreground">{entry.implementation}</p>
            {entry.outcome && <p>{entry.outcome}</p>}
            <EvidenceLink citation={entry.evidence} onSelect={() => select(entry.evidence)} />
          </div>)}
        </section>}
      </div>
      <EvidenceViewer file={file.id} count={file.page_count} page={view.page} citation={view.citation}
        onPage={(page) => setView({ page })} savedPages={"pages" in file ? file.pages : undefined} magnify />
    </div>
  </>;
}

function FactItems({ facts }: { facts: DocumentFacts }) {
  const groups = [
    ["Roles", facts.roles], ["Skills", facts.skills], ["Certifications", facts.certifications],
    ["Responsibilities", facts.responsibilities], ["Education", facts.education], ["Achievements", facts.achievements],
    ["Missing or unreadable details", facts.missing],
  ] as const;
  const visible = groups.filter(([, values]) => !!values?.length);
  if (!visible.length) return null;
  return <section className={section}>
    <h2 className="font-semibold">Extracted details</h2>
    {visible.map(([label, values]) => <div className="space-y-1.5" key={label}>
      <h3 className="text-sm font-medium">{label}</h3>
      <ul className="flex flex-wrap gap-1.5">
        {values?.map((value, index) => <li className="rounded-md border bg-muted/30 px-2 py-1 text-xs" key={index}>{value}</li>)}
      </ul>
    </div>)}
  </section>;
}
