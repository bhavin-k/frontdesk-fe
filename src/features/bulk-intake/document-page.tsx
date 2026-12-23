"use client";

import Link from "next/link";
import { useState } from "react";
import { BriefcaseBusiness, Clock3, FileText, UsersRound, Pencil, ArrowUpRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Pipeline } from "@/features/ats/pipeline";
import { ErrorNotice, PageIntro, useResource } from "@/features/dashboard/ui";
import { JobDescription } from "@/features/dashboard/job-description";
import { formatExperience, intlLocale } from "@/lib/locale";
import { DocumentActions } from "./document-actions";
import { CandidateDetailsEditor } from "./candidate-details";
import { activeFiles, DocumentStatus } from "./document-status";
import { EvidenceLink, EvidenceViewer } from "./evidence-viewer";
import { IdentityForm, JDForm } from "./document-forms";
import { BackLink, useListControls } from "./list-controls";
import { DocumentDetailSkeleton } from "./loading-skeletons";
import { OpeningMetrics } from "./opening-metrics";
import { OpeningStatusAction } from "./opening-status-action";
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
  const controls = useListControls();
  const job = useResource<JobDetails>("/phase2/jds/" + opening, {
    poll: (data) => data && (publicationInProgress.has(data.publication_job?.status ?? "")
      || (data.opening_form?.has_attachment && !data.file_id && !data.published)
      || data.match_run && activeRuns.has(data.match_run.status)) ? 3000 : false,
  });
  const current = job.data;
  const closed = current?.opening_status === "closed";
  const editable = Boolean(current && !current.archived && !closed);
  const applicants = useResource<{ counts: Record<string, number> }>("/ats/pipeline?limit=1&opening=" + opening, {
    enabled: Boolean(current && !current.archived),
    poll: 15000,
  });
  const publication = current?.publication_job;
  const publishing = publicationInProgress.has(publication?.status ?? "");
  const description = current?.pages.map((page) => page.text).filter(Boolean).join("\n\n");
  const requestedTab = controls.params.get("tab");
  const tab = current?.archived ? "role" : requestedTab === "role" || requestedTab === "candidates" || (requestedTab === "requirements" && editable) ? requestedTab : current?.published ? "candidates" : "role";
  return <div className="space-y-4">
    <BackLink fallback="/dashboard/openings" label="Back to openings" />
    {job.error && <ErrorNotice error={job.error} retrying={job.isFetching} retry={() => void job.refetch()} />}
    {job.isPending && <DocumentDetailSkeleton label="Loading job description" />}
    {current && <>
      <section className="space-y-3 rounded-2xl border bg-card p-4 md:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3"><div className="mt-0.5 rounded-xl bg-muted p-3 text-muted-foreground"><BriefcaseBusiness size={22} /></div><div className="min-w-0"><div className="mb-2 flex flex-wrap items-center gap-2"><DocumentStatus status={current.archived ? "archived" : closed ? "closed" : publishing ? "publishing" : current.published ? "open" : "pending_publication"} /><span className="text-xs text-muted-foreground">Job opening</span></div><h1 className="text-2xl font-semibold tracking-tight">{current.title}</h1></div></div>
          <div className="flex flex-wrap items-center gap-2"><OpeningStatusAction job={current} />{editable && <Button variant="outline" onClick={() => controls.change({ tab: "requirements" })}><Pencil size={15} /> Edit job</Button>}{!current.archived && <DocumentActions id={current.id} kind="jd" name={current.title} />}</div>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground"><span className="flex items-center gap-1.5"><Clock3 size={15} /> {current.facts.minimum_months == null ? "Experience not specified" : formatExperience(current.facts.minimum_months) + " minimum experience"}</span><span className="flex items-center gap-1.5"><FileText size={15} /> {current.file_id ? "Job description attached" : "Written job description"}</span></div>
        {Boolean(current.facts.skills.length) && <div className="flex flex-wrap gap-1.5">{current.facts.skills.slice(0, 6).map((skill, index) => <span key={skill + index} className="rounded-md border bg-muted/30 px-2 py-1 text-xs font-medium text-muted-foreground">{skill}</span>)}</div>}
        {!current.archived && <div className="flex flex-wrap items-center gap-2 border-t pt-3">
          <Button nativeButton={false} render={<Link href={matchQueue(current.revision_id)} />}>View CV matches <ArrowUpRight size={14} /></Button>
          {editable && <Button nativeButton={false} variant="outline" render={<Link href={"/dashboard/question-studio?opening=" + current.id} />}>Question bank</Button>}
          {editable && <Button nativeButton={false} variant="outline" render={<Link href={workspacePath + "?kind=jd&opening=" + current.id} />}>Replace JD</Button>}
          <Button nativeButton={false} variant="ghost" render={<Link href={"/dashboard/pipeline?opening=" + current.id} />}>Full pipeline <ArrowUpRight size={14} /></Button>
        </div>}
      </section>
      {editable && Boolean(current.conflicts?.length) && <div className="rounded-xl border border-amber-600/40 p-4 text-sm" role="status">
        <p className="font-semibold">Check the job requirements</p>
        {current.conflicts?.map((conflict) => <p key={conflict}>{conflict}</p>)}
        <Button size="sm" variant="outline" className="mt-2" onClick={() => controls.change({ tab: "requirements" })}>Edit requirements</Button>
      </div>}
      {current.match_run && <RunStatus run={current.match_run} showTitle={false} />}
      {publication?.status === "failed" && <p className="rounded-lg border bg-card p-3 text-sm" role="status">
        {publication.last_error_code
          ? t("phase2.codes." + publication.last_error_code, { defaultValue: "Indexing failed. Publish again to retry." })
          : "Indexing failed. Publish again to retry."}
      </p>}
      {!current.archived && tab !== "candidates" && <OpeningMetrics counts={applicants.data?.counts} overview />}
      <Tabs value={tab} onValueChange={(value) => controls.change({ tab: value })} className="gap-5">
        <TabsList className="h-auto max-w-full justify-start overflow-x-auto">
          {!current.archived && <TabsTrigger value="candidates" className="flex-none"><UsersRound size={15} /> Candidates</TabsTrigger>}
          <TabsTrigger value="role" className="flex-none"><FileText size={15} /> Role overview</TabsTrigger>
          {editable && <TabsTrigger value="requirements" className="flex-none"><Pencil size={15} /> Edit requirements</TabsTrigger>}
        </TabsList>
        <TabsContent value="role">
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-5">
              <section className={section}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-semibold">About the role</h2>
                  {editable && <Button size="sm" variant="outline"
                    onClick={() => controls.change({ tab: "requirements" })}>Edit job</Button>}
                </div>
                <JobDescription key={current.revision_id} text={current.opening_form?.description || description || current.facts.summary} />
                {current.opening_form?.description && description && current.opening_form.description.trim() !== description.trim() && <JobDescription text={description} />}
                {current.additional_details && <div className="space-y-2 border-t pt-4">
                  <h3 className="text-sm font-semibold">Additional details</h3>
                  <p className="whitespace-pre-wrap text-sm">{current.additional_details}</p>
                </div>}
                {([["Required qualifications", current.facts.required], ["Preferred qualifications", current.facts.preferred]] as const).map(([label, qualifications]) =>
                  qualifications.length > 0 && <div className="space-y-3" key={label}>
                    <h3 className="text-sm font-semibold">{label}</h3>
                    <ul className="space-y-2 rounded-xl border bg-muted/20 p-4 text-sm leading-relaxed">
                      {qualifications.map((value, index) => <li className="flex gap-2.5" key={index}>
                        <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary/70" />{value}
                      </li>)}
                    </ul>
                  </div>)}
              </section>
              <FactItems facts={current.facts} />
            </div>
            <div className="min-w-0 space-y-5">
              <section className={section}>
                <h2 className="font-semibold">Job details</h2>
                <dl className="grid gap-4 sm:grid-cols-2">
                  {([["Minimum experience", current.facts.minimum_months], ["Relevant experience", current.facts.relevant_months]] as const).map(([label, months]) =>
                    <div key={label}>
                      <dt className="text-sm text-muted-foreground">{label}</dt>
                      <dd className="mt-1 text-sm font-medium">{formatExperience(months, "Not specified")}</dd>
                    </div>)}
                </dl>
              </section>
              {current.file_id && <EvidenceViewer file={current.file_id} count={current.pages.length} page={page}
                savedPages={current.pages} onPage={setPage} title="Source document" />}
            </div>
          </div>
        </TabsContent>
        {!current.archived && <>
          <TabsContent value="candidates">
            <Pipeline key={current.id} openingId={current.id} />
          </TabsContent>
          {editable && <TabsContent value="requirements">
            <div className={current.file_id ? layout : "max-w-3xl"}>
              <JDForm key={current.revision_id} job={current} indexing={publishing} reload={job.refetch} />
              {current.file_id && <EvidenceViewer file={current.file_id} count={current.pages.length} page={page}
                savedPages={current.pages} onPage={setPage} title="Source document" />}
            </div>
          </TabsContent>}
        </>}
      </Tabs>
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
    <BackLink fallback="/dashboard/candidates" label="Back to candidates" />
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
  const supplied = file.candidate_note_answers ?? {};
  const preferences = ([
    ["Notice period / availability", supplied.notice_period],
    ["Expected compensation", supplied.expected_salary],
    ["Willingness to relocate", supplied.relocation],
    ["Work-mode preference", supplied.work_mode],
  ] as const).filter(([, value]) => Boolean(value));
  const documentedExperience = experience && (experience.months > 0 || !experience.dates_incomplete)
    ? formatExperience(experience.months)
    : t("phase2.experienceUnavailable");
  function select(citation: Citation) {
    setView({ page: citation.page, citation });
    document.getElementById("source-evidence")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  return <>
    <PageIntro title={facts.name || file.name || facts.title} description={facts.title}
      actions={<div className="flex flex-wrap items-center gap-2">
        {file.email_source && <span className="rounded-full border px-3 py-1 text-xs font-medium">{file.email_source.body_only ? "Email profile · no CV attached" : "Email application"}</span>}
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
        {!file.revision_id && file.status === "identity_review" && file.id && <IdentityForm file={file} />}
        {file.revision_id && file.status !== "archived" && <CandidateDetailsEditor key={file.revision_id} file={file} />}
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
              <dt className="text-xs font-medium text-muted-foreground">{file.hr_details?.total_months != null ? "HR-confirmed experience" : t("phase2.documentedExperience")}</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums">{file.hr_details?.total_months != null ? formatExperience(file.hr_details.total_months) : documentedExperience}</dd>
              {file.hr_details?.total_months == null && experience?.dates_incomplete && <dd className="mt-1 text-xs text-muted-foreground">
                {t("phase2.employmentDatesIncomplete")}
              </dd>}
            </div>
            {[["Primary email", facts.email || file.email_source?.sender], ["Phone", file.phone_e164],
              ["City", file.city ?? file.hr_details?.current_city ?? facts.current_city], ["State", file.state ?? file.hr_details?.current_state ?? facts.current_state],
              ...(file.secondary_email ? [["CV email", file.secondary_email]] : [])].map(([label, value]) =>
              <div key={label} className="min-w-0 rounded-lg border bg-muted/25 p-3">
                <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
                <dd className="mt-1 break-words text-sm font-medium">{value || "Unavailable"}</dd>
              </div>)}
          </dl>
          {facts.summary && <p className="whitespace-pre-wrap text-sm">{facts.summary}</p>}
        </section>
        {preferences.length > 0 && <section className={section}>
          <h2 className="font-semibold">Details supplied by candidate</h2>
          <dl className="grid gap-3 sm:grid-cols-2">
            {preferences.map(([label, value]) => <div key={label} className="rounded-lg border bg-muted/25 p-3">
              <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
              <dd className="mt-1 text-sm font-medium">{value}</dd>
            </div>)}
          </dl>
        </section>}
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
        {notes && !file.email_source?.body_only && <section className={section}>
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
        onPage={(page) => setView({ page })} savedPages={"pages" in file ? file.pages : undefined}
        title={file.email_source?.body_only ? "Original email" : undefined} magnify />
    </div>
  </>;
}

function FactItems({ facts }: { facts: DocumentFacts }) {
  const groups = [
    ["Roles", facts.roles], ["Skills", facts.skills], ["Certifications", facts.certifications],
    ["Responsibilities", facts.responsibilities], ["Education", facts.education], ["Achievements", facts.achievements],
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
