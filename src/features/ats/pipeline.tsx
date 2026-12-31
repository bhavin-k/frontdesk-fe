"use client";

import { ContactActions } from "./composer";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, CalendarClock, CheckCircle2, ClipboardCheck, ClipboardList, FileUp, Mail, MailCheck, PhoneCall, Send, UserCheck, Users, XCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Pagination, SearchBox, SelectFilter, useListControls, withReturn, BackLink } from "@/features/bulk-intake/list-controls";
import { workspacePath } from "@/features/bulk-intake/workspace";
import { useBusiness } from "@/features/dashboard/business-context";
import { EmptyState, ErrorNotice, PageIntro, useResource } from "@/features/dashboard/ui";
import { api, displayTime } from "@/features/recruitment/api";
import type { Paged } from "@/features/bulk-intake/types";
import { TableCardSkeleton } from "@/components/loading-skeletons";
import { cn } from "@/lib/utils";

export const steps = [
  ["review", "Review CV match"],
  ["shortlisted", "Shortlisted"],
  ["waiting", "Waiting for booking"],
  ["scheduled", "Screening scheduled"],
  ["screening_review", "Review screening"],
  ["interview", "Human interview"],
  ["closed", "Closed"],
] as const;

const stageStyles = {
  review: { icon: ClipboardList, tone: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-900" },
  shortlisted: { icon: UserCheck, tone: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-900" },
  waiting: { icon: Mail, tone: "bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/40 dark:text-sky-200 dark:border-sky-900" },
  scheduled: { icon: CalendarClock, tone: "bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/40 dark:text-violet-200 dark:border-violet-900" },
  screening_review: { icon: ClipboardCheck, tone: "bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/40 dark:text-orange-200 dark:border-orange-900" },
  interview: { icon: Users, tone: "bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/40 dark:text-teal-200 dark:border-teal-900" },
  closed: { icon: XCircle, tone: "bg-muted text-muted-foreground border-border" },
};

function StageBadge({ step }: { step: PipelineRow["step"] }) {
  const { icon: Icon, tone } = stageStyles[step];
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium", tone)}>
    <Icon size={13} aria-hidden="true" />{steps.find(([key]) => key === step)?.[1]}
  </span>;
}

function HiringStageFlow({ selected, counts, includeClosed, onSelect }: {
  selected: string;
  counts?: Record<string, number>;
  includeClosed: boolean;
  onSelect?: (stage: PipelineRow["step"]) => void;
}) {
  const stages = steps.filter(([key]) => includeClosed || key !== "closed");
  return <div className="overflow-x-auto overscroll-x-contain px-0.5 py-1">
    <ol aria-label={onSelect ? "Hiring stage flow" : "Application progress"}
      className={cn("grid auto-cols-fr grid-flow-col gap-5", includeClosed ? "min-w-[43rem]" : "min-w-[36rem]")}>
      {stages.map(([key, label], index) => {
        const { icon: Icon, tone } = stageStyles[key];
        const active = selected === key;
        const style = cn("flex h-full w-full min-w-0 flex-col justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-left",
          onSelect || active ? tone : "bg-muted/25 text-muted-foreground",
          active && "ring-1 ring-current",
          onSelect ? "min-h-[4rem] transition hover:brightness-[0.98] focus-visible:outline-2 focus-visible:outline-ring" : "min-h-[3.25rem]");
        return <li key={key} className="relative min-w-0">
          {index > 0 && <span className="pointer-events-none absolute inset-y-0 -left-5 flex w-5 items-center justify-center text-muted-foreground/75" aria-hidden="true">
            <ArrowRight size={17} strokeWidth={1.8} />
          </span>}
          {onSelect ? <button type="button" aria-pressed={active} className={style}
            title={key === "closed" ? "Applications can close at any stage" : label} onClick={() => onSelect(key)}>
            <span className="flex items-center justify-between gap-1">
              <Icon size={15} className="shrink-0" aria-hidden="true" />
              <span className="text-lg font-semibold leading-none tabular-nums">{counts ? counts[key] ?? 0 : "—"}</span>
            </span>
            <span className="text-xs font-semibold leading-tight">{label}</span>
          </button> : <div aria-current={active ? "step" : undefined} className={style}
            title={key === "closed" ? "Applications can close at any stage" : label}>
            {active ? <CheckCircle2 size={15} aria-hidden="true" /> : <Icon size={15} aria-hidden="true" />}
            <span className="text-xs font-medium leading-tight">{label}</span>
          </div>}
        </li>;
      })}
    </ol>
  </div>;
}

export type PipelineRow = {
  id: string;
  application: boolean;
  step: typeof steps[number][0];
  candidate_id: string;
  opening_id: string;
  resume_revision_id: string;
  job_revision_id: string;
  updated_at: string;
  name: string;
  title: string;
  match_score: string | number | null;
  screening_score: string | number | null;
  cv_depth_score: string | number | null;
  interview_score: string | number | null;
  automation_paused_at: string | null;
  screening_id: string | null;
  screening_status: string | null;
  invite_status: string | null;
  attention: string | null;
};

type PipelinePage = Paged<PipelineRow> & {
  counts: Record<string, number>;
  openings: { id: string; title: string }[];
  candidate?: { id: string; name: string } | null;
};
type Application = PipelineRow & {
  stage:string; email:string; phone_e164:string|null; completed_screening:boolean;
  interview_ready?: boolean;
  interview_at?: string | null;
  mail_test_mode?: boolean;
  ai_calls_enabled?: boolean;
  screening_starts_at?: string | null;
  screening_consent_at?: string | null;
  screening_slot_active?: boolean;
  automatic_call_scheduled?: boolean;
  information_pending?: string[];
  information_answers?: Record<string, string>;
  events: { id: string; occurred_at: string; reason: string | null;
    after_data: { kind?:string; action?: string; decision?: string; starts_at?: string; interview_at?: string; direction?: "inbound" | "outbound"; subject?: string; from?: string; to?: string } }[];
};

const pipelinePath = "/dashboard/pipeline";
export const screeningPath = "/dashboard/screening/";
const screeningTime = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short",
  hour: "numeric", minute: "numeric", timeZoneName: "short",
});
const eventLabel: Record<string, string> = {
  reopen:"Application reopened",reopen_interview:"Reopened for human interview",
  retake:"HR approved another screening",
  interview: "Moved to human interview", reschedule_interview: "Human interview rescheduled", reject: "Application rejected", log_call: "Human call logged",
  accept: "Shortlisted", rejected: "Match rejected",
  pause: "Automation paused", resume: "Automation resumed", reschedule: "Reschedule requested",
  reply: "Candidate replied", sent: "Email sent", queued: "Email queued",
  captured: "Test email captured",
  failed: "Email failed", unknown: "Email delivery needs checking", booked: "Screening booked",
  completed: "Screening completed", cancelled: "Booking cancelled", superseded: "Booking changed",
};

export function Pipeline({ screeningReview = false, openingId }: {
  screeningReview?: boolean; openingId?: string;
}) {
  const controls = useListControls();
  const { base } = useBusiness();
  const [selection, setSelection] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [sendSummary, setSendSummary] = useState("");
  const opening = openingId ?? controls.params.get("opening") ?? "";
  const candidate = controls.params.get("candidate");
  const step = screeningReview ? "screening_review" : controls.params.get("step") ?? "";
  const q = controls.params.get("q") ?? "";
  const interviewReady = controls.params.get("interview_ready") === "true";
  const query = controls.query();
  if (opening) query.set("opening", opening);
  if (candidate) query.set("candidate", candidate);
  if (step) query.set("step", step);
  if (q) query.set("q", q);
  if (interviewReady) query.set("interview_ready", "true");
  const result = useResource<PipelinePage>("/ats/pipeline?" + query, { poll: true });

  async function sendSelected() {
    if (!base || sending || selection.length === 0) return;
    setSending(true);
    let sent = 0;
    const failed: string[] = [];
    for (const id of selection) {
      try {
        await api(base + "/ats/applications/" + id + "/invite", { method: "POST", body: "{}" });
        sent++;
      } catch (error) {
        failed.push(error instanceof Error ? error.message : "An invitation could not be queued.");
      }
    }
    setSelection([]);
    setSendSummary(failed.length ? `${sent} queued. ${failed.length} need attention. ${failed[0]}` : `${sent} invitations queued.`);
    setSending(false);
    await result.refetch();
  }

  return <section className="space-y-5">
    {!openingId && <PageIntro title={screeningReview ? "Screening results" : "Hiring pipeline"}
      description={screeningReview ? "Review completed calls, evidence, and scores." : "See where applicants are and what needs your attention."}
      actions={!screeningReview && <Button variant="outline" render={<Link href={workspacePath} />}>
        <FileUp size={16} /> Upload
      </Button>} />}
    {candidate && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <Users size={18} className="shrink-0 text-primary" />
        <div><p className="text-xs text-muted-foreground">Candidate filter</p>
          <p className="font-semibold">{result.data?.candidate?.name ?? (result.isPending ? "Loading candidate…" : "Selected candidate")}</p></div>
      </div>
      <Button size="sm" variant="outline" onClick={() => { setSelection([]); controls.change({ candidate: "" }); }}>
        <XCircle size={15} /> Clear filter
      </Button>
    </div>}
    {!screeningReview && <section className="space-y-2.5 rounded-xl border bg-card p-3.5 sm:p-4" aria-label="Hiring stages">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h2 className="font-semibold">Hiring stages</h2><p className="text-sm text-muted-foreground">Select a stage to filter applicants.</p></div>
        <Button size="sm" variant={step ? "outline" : "secondary"} aria-pressed={!step}
          onClick={() => controls.change({ step: "", interview_ready: "" })}>{candidate ? "All applications" : "All applicants"} {result.data ? Object.values(result.data.counts).reduce((a, b) => a + b, 0) : "—"}</Button>
      </div>
      <HiringStageFlow selected={step} counts={result.data?.counts} includeClosed
        onSelect={value => controls.change({ step: step === value ? "" : value, interview_ready: "" })} />
    </section>}
    <div className="flex flex-wrap items-center gap-3">
      <SearchBox value={q} label={openingId ? "Find an applicant" : "Find an applicant or opening"} onChange={(value) => controls.change({ q: value })} />
      {!openingId && <SelectFilter label="Opening" value={opening} onChange={(value) => controls.change({ opening: value })}>
        <option value="">All openings</option>
        {result.data?.openings.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
      </SelectFilter>}
      {(screeningReview || step === "screening_review" || interviewReady) &&
        <Button variant={interviewReady ? "default" : "outline"} aria-pressed={interviewReady}
          onClick={() => controls.change({ interview_ready: interviewReady ? "" : "true" })}>
          Ready for interview
        </Button>}
      {opening && !openingId && <Button variant="ghost" render={<Link href={"/dashboard/question-studio?opening=" + opening} />}>Question bank</Button>}
      {openingId && <Button nativeButton={false} variant="outline" render={<Link href={workspacePath + "?kind=cv"} />}><FileUp size={15} /> Upload CVs</Button>}
      {selection.length > 0 && <Button loading={sending} onClick={() => void sendSelected()}>Send {selection.length} selected invites</Button>}
    </div>
    {sendSummary && <p role="status" className="text-sm">{sendSummary}</p>}
    {result.isPending && <TableCardSkeleton />}
    {result.error && <ErrorNotice error={result.error} retry={() => void result.refetch()} />}
    {result.data && (result.data.items.length ? <div className="overflow-hidden rounded-xl border bg-card">
      <div className="flex items-center justify-between border-b bg-muted/20 px-4 py-3"><h2 className="text-sm font-semibold">{candidate ? "Applications" : "Applicants"}</h2><span className="text-xs text-muted-foreground">{result.data.total} results</span></div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[46rem] text-left text-sm">
          <thead className="border-b bg-muted/40 text-xs font-medium text-muted-foreground"><tr>
            <th scope="col" className="w-12 px-3 py-3"><span className="sr-only">Select</span></th>
            <th scope="col" className="px-3 py-3">Candidate</th>
            <th scope="col" className="px-3 py-3">CV match</th>
            <th scope="col" className="px-3 py-3">Stage</th>
            <th scope="col" className="px-3 py-3">Screening</th>
            <th scope="col" className="px-3 py-3">Updated</th>
            <th scope="col" className="px-3 py-3"><span className="sr-only">Actions</span></th>
          </tr></thead>
          <tbody className="divide-y">{result.data.items.map((row) => {
            const pair = workspacePath + "/matches/" + row.resume_revision_id + "/" + row.job_revision_id;
            const href = screeningReview && row.screening_id ? screeningPath + row.screening_id
              : row.application ? pipelinePath + "/" + row.id : pair;
            return <tr key={row.id + row.job_revision_id} className="hover:bg-muted/20">
              <td className="px-3 py-3 text-center">
                {!screeningReview && row.step === "shortlisted" && !row.screening_id && (!row.attention || row.attention === "Publish the question bank") &&
                  <input type="checkbox" aria-label={"Select " + row.name + " for screening invitation"}
                    disabled={sending || (selection.length >= 100 && !selection.includes(row.id))}
                    checked={selection.includes(row.id)} onChange={(event) => {
                      const checked = event.target.checked;
                      setSelection((current) => checked ? [...current, row.id] : current.filter((item) => item !== row.id));
                    }} />}
              </td>
              <td className="min-w-44 px-3 py-3">
                <div className="flex items-center gap-2.5"><span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">{row.name.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase()}</span>
                  <div className="min-w-0"><Link href={withReturn(href, controls.here)} className="font-semibold hover:underline">{row.name}</Link>
                    {!openingId && <p className="text-xs text-muted-foreground">{row.title}</p>}</div></div>
              </td>
              <td className="whitespace-nowrap px-3 py-3 font-semibold tabular-nums">{row.match_score == null ? "—" : <Link href={withReturn(pair, controls.here)} className={cn("rounded-md bg-muted px-2 py-1 hover:underline", Number(row.match_score) > 75 && "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300")}>{Number(row.match_score).toFixed(0)}%</Link>}</td>
              <td className="px-3 py-3"><StageBadge step={row.step} />{row.attention && <p className="mt-1 text-xs font-medium text-amber-600 dark:text-amber-400">{row.attention}</p>}</td>
              <td className="whitespace-nowrap px-3 py-3 font-semibold tabular-nums">{row.screening_score == null ? "—" : row.screening_id ? <Link className="hover:underline" href={withReturn(screeningPath + row.screening_id, controls.here)}>{Number(row.screening_score).toFixed(0)}%</Link> : Number(row.screening_score).toFixed(0) + "%"}</td>
              <td className="whitespace-nowrap px-3 py-3 text-xs text-muted-foreground">{displayTime(row.updated_at)}</td>
              <td className="whitespace-nowrap px-3 py-3 text-right"><Button nativeButton={false} size="sm" variant="outline" render={<Link href={withReturn(href, controls.here)} />}>
                {screeningReview ? "Review screening" : row.application ? "Open application" : "Review match"}<ArrowUpRight size={15} aria-hidden="true" />
              </Button></td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      <Pagination total={result.data.total} page={controls.page} size={controls.size}
        onPage={(page) => controls.change({ page: String(page) })} />
    </div> : <EmptyState title={screeningReview ? "No completed screenings" : "No applicants in this view"}
      description={screeningReview ? "Completed screening calls appear here for review." : "Try another opening or hiring step, or upload documents to find matches."} />)}
  </section>;
}

function mailLabel(kind?:string,status?:string){
  if(kind==="reply:manipulation"||kind==="reply:irrelevant"||kind==="reply:flagged")return "Flagged · no automated reply";
  if(kind==="reply:review")return "Request for HR review";
  if(kind==="reply:in_call")return "During call · logged only";
  if(kind==="hr_message")return "HR email · "+status;
  if(kind?.startsWith("review_ack:"))return "Review acknowledgement · "+status;
  return kind?.replace(/^reply:/,"").split(":")[0].replaceAll("_"," ") || "Email";
}

type ApplicationAction = "interview" | "reschedule_interview" | "reject" | "log_call" | "pause" | "resume" | "reschedule";

export function ApplicationPage({ id }: { id: string }) {
  const { t } = useTranslation("dashboard");
  const controls = useListControls();
  const { base, business } = useBusiness();
  const result = useResource<Application>("/ats/applications/" + id, { poll: true });
  // Each opened action gets its own note and request id: a note never carries into another action's
  // message, and a retry reuses the id so the backend does not send the email twice.
  const [draft, setDraft] = useState<{ action: ApplicationAction; note: string; interviewAt: string; requestId: string }>();
  const action = draft?.action;
  const note = draft?.note ?? "";
  const interviewAt = draft?.interviewAt ?? "";
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error>();
  const [notice, setNotice] = useState("");
  const row = result.data;
  const fieldsPending = row?.information_pending ?? [];
  const answers = Object.entries(row?.information_answers ?? {});
  const interviewAction = action === "interview" || action === "reschedule_interview";
  const replaceTest = row?.mail_test_mode === false
    && row.screening_status === "invited" && row.invite_status === "captured";

  function openAction(next: ApplicationAction) {
    if (next === action) return;
    setError(undefined);
    setDraft({ action: next, note: "", interviewAt: "", requestId: crypto.randomUUID() });
  }

  function closeAction() {
    setDraft(undefined);
    setError(undefined);
  }

  async function save() {
    if (!draft || !action || !base || !note.trim() || (interviewAction && !interviewAt)) return;
    setSaving(true);
    setError(undefined);
    try {
      await api(base + "/ats/applications/" + id + "/actions", {
        method: "POST", body: JSON.stringify({
          action, note, request_id: draft.requestId,
          interview_at: interviewAction ? new Date(interviewAt + ":00+05:30").toISOString() : undefined,
        }),
      });
      if (action !== "reschedule_interview") setNotice("Application updated.");
      if (action === "reschedule_interview") setNotice("Interview updated. Confirmation email queued.");
      setDraft(undefined);
      await result.refetch();
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setSaving(false);
    }
  }

  async function screeningAction(kind: "invite" | "start-ai", replace = false) {
    if (!base || saving) return;
    setSaving(true);
    setError(undefined);
    try {
      await api(base + "/ats/applications/" + id + "/" + kind, {
        method: "POST", body: replace ? JSON.stringify({ replace_test: true }) : "{}",
      });
      setNotice(kind === "invite" ? "Screening invitation queued." : "Screening call queued.");
      await result.refetch();
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setSaving(false);
    }
  }

  async function resendInvite() {
    if (!base || saving) return;
    setSaving(true);
    setError(undefined);
    try {
      await api(base + "/ats/applications/" + id + "/actions", {
        method: "POST", body: JSON.stringify({
          action: "resend_invite", note: "Resent the screening invite.", request_id: crypto.randomUUID(),
        }),
      });
      setNotice("Screening invitation queued with a new booking link.");
      await result.refetch();
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setSaving(false);
    }
  }

  async function testLink(screening: string) {
    if (!base) return;
    try {
      const link = await api<{ url: string }>(base + "/ats/screenings/" + screening + "/test-link");
      const url = new URL(link.url);
      if (url.origin === location.origin && url.pathname.startsWith("/screening-booking/")) {
        location.assign(url.pathname);
      }
    } catch (cause) {
      setError(cause as Error);
    }
  }

  return <section className="space-y-5">
    <BackLink fallback={pipelinePath} label="Back to hiring pipeline" />
    {result.isPending && <TableCardSkeleton />}
    {result.error && <ErrorNotice error={result.error} retry={() => void result.refetch()} />}
    {row && <>
      <PageIntro title={row.name} description={row.title} actions={<div className="flex flex-wrap gap-2">
        <ContactActions row={row} refresh={result.refetch}/>
        <Button variant="outline" render={<Link href={withReturn(workspacePath + "/cvs/" + row.resume_revision_id, controls.here)} />}>Open CV</Button>
        <Button variant="outline" render={<Link href={withReturn(workspacePath + "/jds/" + row.opening_id, controls.here)} />}>Open JD</Button>
        {row.screening_id && <Button render={<Link href={withReturn(screeningPath + row.screening_id, controls.here)} />}>
          <ClipboardCheck size={16} /> Screening
        </Button>}
      </div>} />
      <section className="space-y-4 rounded-xl border bg-card p-5">
        <HiringStageFlow selected={row.step} includeClosed={row.step === "closed"} />
        {row.step === "interview" && row.interview_at && <div className="flex items-center gap-3 rounded-lg border border-teal-500/30 bg-teal-500/5 p-4">
          <CalendarClock className="size-5 text-teal-600 dark:text-teal-400" />
          <div><p className="text-xs text-muted-foreground">Scheduled human interview</p>
            <time className="text-sm font-medium" dateTime={row.interview_at}>{screeningTime.format(new Date(row.interview_at))}</time></div>
        </div>}
        {row.interview_score !== null && <section className="grid gap-3 rounded-xl bg-muted/40 p-4 sm:grid-cols-3">
          <div><p className="text-sm text-muted-foreground">Screening</p><strong>{Number(row.screening_score).toFixed(2)}%</strong></div>
          <div><p className="text-sm text-muted-foreground">CV technical depth</p><strong>{Number(row.cv_depth_score).toFixed(2)}%</strong></div>
          <div><p className="text-sm text-muted-foreground">Interview score</p><strong>{Number(row.interview_score).toFixed(2)}%</strong>
            <p className="text-xs text-muted-foreground">{row.interview_ready ? "Ready for interview review" : "Review screening evidence"}</p>
          </div>
        </section>}
        {row.attention === "Publish the question bank" &&
          <Button render={<Link href={"/dashboard/question-studio?opening=" + row.opening_id} />}>Set up screening questions</Button>}
        {row.attention && <p className="text-sm font-medium text-amber-600 dark:text-amber-400">{row.attention}</p>}
        {row.step !== "closed" && row.screening_starts_at && <section className="space-y-3 rounded-lg border bg-muted/40 p-4" aria-label="Screening booking">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-muted-foreground">Candidate-selected time</dt>
              <dd className="font-medium"><time dateTime={row.screening_starts_at}>{screeningTime.format(new Date(row.screening_starts_at))}</time></dd>
            </div>
            <div><dt className="text-muted-foreground">Call consent</dt>
              <dd className="font-medium">{row.screening_consent_at
                ? <>Confirmed <time dateTime={row.screening_consent_at}>{screeningTime.format(new Date(row.screening_consent_at))}</time></>
                : "Pending"}</dd>
            </div>
          </dl>
          {row.screening_status === "booked" && row.ai_calls_enabled && row.automatic_call_scheduled
            && !row.automation_paused_at && <p className="text-sm" role="status">
            Frontdesk will call automatically at the selected time.
          </p>}
        </section>}
        {row.invite_status === "captured" && <p className="text-sm text-muted-foreground">
          Frontdesk captured the invitation locally in test mode.
        </p>}
        {fieldsPending.length > 0 && <div className="space-y-1 text-sm">
          <p className="font-medium">{t("screeningInformation.pending")}</p>
          <ul className="list-disc pl-5 text-muted-foreground">
            {fieldsPending.map((field) => <li key={field}>{t(`screeningInformation.fields.${field}`)}</li>)}
          </ul>
        </div>}
        {answers.length > 0 && <div className="space-y-1 text-sm">
          <h3 className="font-medium">{t("screeningInformation.collected")}</h3>
          <dl className="grid gap-2 sm:grid-cols-2">
            {answers.map(([field, value]) => <div key={field}>
              <dt className="text-muted-foreground">{t(`screeningInformation.fields.${field}`)}</dt>
              <dd>{value}</dd>
            </div>)}
          </dl>
        </div>}
        {notice && <p role="status" className="text-sm">{notice}</p>}
        {!action && error && <ErrorNotice error={error} />}
        {row.step==="closed" && <p className="text-sm font-medium">Closed · {row.stage}</p>}
        {row.step !== "closed" && <div className="flex flex-wrap gap-2">
          {!row.automation_paused_at && (row.step === "shortlisted" && !row.screening_id || row.attention === "Invite expired") &&
            <Button loading={!action && saving} onClick={() => void screeningAction("invite")}>
              {row.attention === "Invite expired" ? "Send new link" : "Send screening invite"}
            </Button>}
          {(row.attention === "Check email delivery" || row.attention === "Email failed") &&
            <Button loading={!action && saving} onClick={() => void resendInvite()}>Resend invite</Button>}
          {!row.automation_paused_at && replaceTest &&
            <Button loading={!action && saving} onClick={() => void screeningAction("invite", true)}>
              Send live screening invite
            </Button>}
          {row.step === "waiting" && row.screening_id && row.mail_test_mode && !fieldsPending.length && business?.role !== "viewer" &&
            <Button variant="outline" onClick={() => void testLink(row.screening_id!)}>Open test booking link</Button>}
          {!row.automation_paused_at && row.screening_status === "booked" && row.ai_calls_enabled
            && row.screening_consent_at && row.screening_slot_active && !row.automatic_call_scheduled &&
            <Button loading={!action && saving} onClick={() => void screeningAction("start-ai")}>Start AI screening</Button>}
          {row.step !== "interview" && <Button variant="outline" onClick={() => openAction(row.automation_paused_at ? "resume" : "pause")}>
            {row.automation_paused_at ? "Resume automation" : "Pause automation"}
          </Button>}
          {row.step === "scheduled" && !row.automation_paused_at &&
            <Button variant="outline" onClick={() => openAction("reschedule")}>Reschedule</Button>}
          <Button variant="outline" onClick={() => openAction("log_call")}><PhoneCall size={16} /> Log human call</Button>
          {row.step !== "interview" && <Button variant="outline" onClick={() => openAction("interview")}>Move to human interview</Button>}
          {row.step === "interview" && <Button variant="outline" onClick={() => openAction("reschedule_interview")}><CalendarClock size={16} /> Reschedule interview</Button>}
          <Button variant="outline" onClick={() => openAction("reject")}>Reject application</Button>
        </div>}
        {draft && <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void save(); }}>
          {interviewAction && <label className="block text-sm font-medium">{action === "reschedule_interview" ? "New interview date and time (IST)" : "Interview date and time (IST)"}
            <input type="datetime-local" required value={interviewAt} onChange={(event) => setDraft({ ...draft, interviewAt: event.target.value })}
              className="mt-2 block h-10 w-full max-w-sm rounded-md border bg-background px-3 text-sm" />
          </label>}
          <label className="block text-sm font-medium">{action === "log_call" ? "Call notes" : interviewAction ? "Note to the candidate (meeting link, location or instructions)" : "Reason for this decision"}
            <Textarea className="mt-2" required maxLength={1000} value={note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} />
          </label>
          {action === "interview" && <p className="text-sm text-muted-foreground">The interview invitation will be emailed to the candidate.</p>}
          {action === "reschedule_interview" && <p className="text-sm text-muted-foreground">The updated interview time will be emailed in the existing conversation.</p>}
          {action === "reject" && ["screening_review", "interview"].includes(row.step) && <p className="text-sm text-muted-foreground">A polite rejection email will be queued. Your decision notes stay internal.</p>}
          {error && <ErrorNotice error={error} />}
          <div className="flex gap-2">
            <Button type="submit" loading={saving} disabled={!note.trim() || (interviewAction && !interviewAt)}>
              {action === "reschedule_interview" ? "Reschedule & notify" : action === "interview" ? "Schedule & send invitation" : action === "reject" && ["screening_review", "interview"].includes(row.step) ? "Reject & notify" : "Save"}
            </Button>
            <Button variant="outline" type="button" disabled={saving} onClick={closeAction}>Cancel</Button>
          </div>
        </form>}
      </section>
      <section className="space-y-3 rounded-xl border bg-card p-5">
        <h2 className="font-semibold">Application timeline</h2>
        {row.events.length ? <ol className="space-y-4 border-l border-border pl-4 sm:pl-6">{row.events.map((event) => {
          const mail = event.after_data.direction;
          const incoming = mail === "inbound";
          const tone = incoming ? "bg-sky-50 border-sky-200 dark:bg-sky-950/30 dark:border-sky-900" : mail === "outbound"
            ? "bg-emerald-50 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-900" : "bg-muted/35";
          const Icon = incoming ? MailCheck : mail === "outbound" ? Send : CalendarClock;
          return <li key={event.id} className="relative">
            <span className={cn("absolute -left-[29px] top-2 flex size-6 items-center justify-center rounded-full border bg-background text-muted-foreground sm:-left-[37px]", tone)}><Icon size={13} aria-hidden="true" /></span>
            <div className={cn("space-y-2 rounded-lg border p-4", tone)}>
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <strong>{eventLabel[event.after_data.action ?? event.after_data.decision ?? ""] ?? "Recruiter decision"}</strong>
                <time className="text-xs text-muted-foreground" dateTime={event.occurred_at}>{displayTime(event.occurred_at)}</time>
              </div>
              {mail && <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="rounded-md border bg-background px-2 py-1">{mailLabel(event.after_data.kind,event.after_data.action)}</span>
              <ContactActions row={row} parent={{id:event.id,subject:event.after_data.subject}} refresh={result.refetch}/>
            </div>}
            {mail && <div className="min-w-0 text-xs text-muted-foreground">
                <p className="break-all">{incoming ? "From" : "To"} {incoming ? event.after_data.from : event.after_data.to}</p>
                {event.after_data.subject && <p className="mt-1 break-words font-medium text-foreground">{event.after_data.subject}</p>}
              </div>}
              {event.after_data.starts_at && <p className="text-sm text-muted-foreground">Screening time <time dateTime={event.after_data.starts_at}>{screeningTime.format(new Date(event.after_data.starts_at))}</time></p>}
              {event.after_data.interview_at && <p className="text-sm text-muted-foreground">Interview time <time dateTime={event.after_data.interview_at}>{screeningTime.format(new Date(event.after_data.interview_at))}</time></p>}
              {event.reason && <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{event.reason}</p>}
            </div>
          </li>;
        })}</ol> : <p className="text-sm text-muted-foreground">Recruiter decisions and call notes will appear here.</p>}
      </section>
    </>}
  </section>;
}
