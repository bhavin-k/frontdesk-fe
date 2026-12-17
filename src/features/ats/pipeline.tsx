"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ClipboardCheck, FileUp, PhoneCall } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Pagination, SearchBox, SelectFilter, useListControls, withReturn, BackLink } from "@/features/bulk-intake/list-controls";
import { workspacePath } from "@/features/bulk-intake/workspace";
import { useBusiness } from "@/features/dashboard/business-context";
import { EmptyState, ErrorNotice, PageIntro, useResource } from "@/features/dashboard/ui";
import { HiringPipeline } from "@/features/workspace/pipeline";
import { api, displayTime } from "@/features/recruitment/api";
import type { Paged } from "@/features/bulk-intake/types";
import { TableCardSkeleton } from "@/components/loading-skeletons";

export const steps = [
  ["review", "Review CV match"],
  ["shortlisted", "Shortlisted"],
  ["waiting", "Waiting for booking"],
  ["scheduled", "Screening scheduled"],
  ["screening_review", "Review screening"],
  ["interview", "Human interview"],
  ["closed", "Closed"],
] as const;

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
  screening_id: string | null;
  attention: string | null;
};

type PipelinePage = Paged<PipelineRow> & {
  counts: Record<string, number>;
  openings: { id: string; title: string }[];
};
type Application = PipelineRow & {
  mail_test_mode?: boolean;
  ai_calls_enabled?: boolean;
  events: { id: string; occurred_at: string; reason: string | null; after_data: { action?: string; decision?: string } }[];
};

const pipelinePath = "/dashboard/pipeline";
export const screeningPath = pipelinePath + "/screening/";
const eventLabel: Record<string, string> = {
  interview: "Moved to human interview", reject: "Application rejected", log_call: "Human call logged",
  accept: "Shortlisted", rejected: "Match rejected",
  reply: "Candidate replied", sent: "Email sent", queued: "Email queued",
  failed: "Email failed", unknown: "Email delivery needs checking", booked: "Screening booked",
  completed: "Screening completed", cancelled: "Booking cancelled", superseded: "Booking changed",
};

export function Pipeline({ screeningReview = false }: { screeningReview?: boolean }) {
  const controls = useListControls();
  const { business, base } = useBusiness();
  const [selection, setSelection] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [sendSummary, setSendSummary] = useState("");
  const legacy = controls.params.get("view") === "existing" || business?.role === "viewer";
  const opening = controls.params.get("opening") ?? "";
  const candidate = controls.params.get("candidate");
  const step = screeningReview ? "screening_review" : controls.params.get("step") ?? "";
  const q = controls.params.get("q") ?? "";
  const query = controls.query();
  if (opening) query.set("opening", opening);
  if (candidate) query.set("candidate", candidate);
  if (step) query.set("step", step);
  if (q) query.set("q", q);
  const result = useResource<PipelinePage>("/ats/pipeline?" + query, { enabled: !legacy, poll: true });

  if (legacy) return <div className="space-y-4">
    {business?.role !== "viewer" && <Link href={pipelinePath} className="text-sm font-medium text-primary hover:underline">
      Back to hiring pipeline
    </Link>}
    <HiringPipeline />
  </div>;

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
    <PageIntro title={screeningReview ? "Screening results" : "Pipeline"}
      description={screeningReview ? "Review completed calls, evidence, and scores." : "See where applicants are and what needs your attention."}
      actions={!screeningReview && <Button variant="outline" render={<Link href={workspacePath} />}>
        <FileUp size={16} /> Upload
      </Button>} />
    {!screeningReview && <div className="flex flex-wrap items-center gap-2" aria-label="Hiring steps">
      {steps.map(([value, label], index) => <div key={value} className="flex items-center gap-2">
        {index > 0 && value !== "closed" && <ArrowRight size={14} className="text-muted-foreground" aria-hidden="true" />}
        <Button aria-pressed={step === value} variant={step === value ? "default" : "outline"} size="sm"
          onClick={() => controls.change({ step: step === value ? "" : value })}>
          {label} <span className="tabular-nums opacity-75">{result.data?.counts[value] ?? "—"}</span>
        </Button>
      </div>)}
    </div>}
    <div className="flex flex-wrap items-center gap-3">
      <SearchBox value={q} label="Find an applicant or opening" onChange={(value) => controls.change({ q: value })} />
      <SelectFilter label="Opening" value={opening} onChange={(value) => controls.change({ opening: value })}>
        <option value="">All openings</option>
        {result.data?.openings.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
      </SelectFilter>
      {!screeningReview && <Button variant="ghost" render={<Link href={pipelinePath + "?view=existing"} />}>Earlier applications</Button>}
      {!screeningReview && <Button variant="ghost" render={<Link href="/dashboard/interviews" />}>Interview calendar</Button>}
      {selection.length > 0 && <Button loading={sending} onClick={() => void sendSelected()}>Send {selection.length} selected invites</Button>}
    </div>
    {sendSummary && <p role="status" className="text-sm">{sendSummary}</p>}
    {result.isPending && <TableCardSkeleton />}
    {result.error && <ErrorNotice error={result.error} retry={() => void result.refetch()} />}
    {result.data && (result.data.items.length ? <div className="overflow-hidden rounded-xl border bg-card">
      <ul className="divide-y">
        {result.data.items.map((row) => {
          const pair = workspacePath + "/matches/" + row.resume_revision_id + "/" + row.job_revision_id;
          const href = screeningReview && row.screening_id ? screeningPath + row.screening_id
            : row.application ? pipelinePath + "/" + row.id : pair;
          return <li key={row.id + row.job_revision_id} className="flex flex-wrap items-center gap-4 p-4">
            {!screeningReview && row.step === "shortlisted" && !row.screening_id && !row.attention &&
              <input type="checkbox" aria-label={"Select " + row.name + " for screening invitation"}
                disabled={sending || (selection.length >= 100 && !selection.includes(row.id))}
                checked={selection.includes(row.id)} onChange={(event) => {
                  const checked = event.target.checked;
                  setSelection((current) => checked ? [...current, row.id] : current.filter((item) => item !== row.id));
                }} />}
            <div className="min-w-40 flex-1">
              <Link href={withReturn(href, controls.here)} className="font-semibold hover:underline">{row.name}</Link>
              <p className="text-sm text-muted-foreground">{row.title}</p>
            </div>
            <div className="text-sm">
              <p>{steps.find(([key]) => key === row.step)?.[1]}</p>
              {row.attention && <p className="font-medium text-amber-600 dark:text-amber-400">{row.attention}</p>}
            </div>
            <Button size="sm" variant="outline" render={<Link href={withReturn(href, controls.here)} />}>
              {screeningReview ? "Review screening" : row.application ? "Open application" : "Review match"}
            </Button>
          </li>;
        })}
      </ul>
      <Pagination total={result.data.total} page={controls.page} size={controls.size}
        onPage={(page) => controls.change({ page: String(page) })} />
    </div> : <EmptyState title={screeningReview ? "No completed screenings" : "No applicants in this view"}
      description={screeningReview ? "Completed screening calls appear here for review." : "Try another opening or hiring step, or upload documents to find matches."} />)}
  </section>;
}

export function ApplicationPage({ id }: { id: string }) {
  const controls = useListControls();
  const { base } = useBusiness();
  const result = useResource<Application>("/ats/applications/" + id, { poll: true });
  const [action, setAction] = useState<"interview" | "reject" | "log_call">();
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error>();
  const [notice, setNotice] = useState("");
  const row = result.data;

  async function save() {
    if (!action || !base || !note.trim()) return;
    setSaving(true);
    setError(undefined);
    try {
      await api(base + "/ats/applications/" + id + "/actions", {
        method: "POST", body: JSON.stringify({ action, note, request_id: crypto.randomUUID() }),
      });
      setAction(undefined);
      setNote("");
      await result.refetch();
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setSaving(false);
    }
  }

  async function screeningAction(kind: "invite" | "start-ai") {
    if (!base || saving) return;
    setSaving(true);
    setError(undefined);
    try {
      await api(base + "/ats/applications/" + id + "/" + kind, { method: "POST", body: "{}" });
      setNotice(kind === "invite" ? "Screening invitation queued." : "Screening call queued.");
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
    <BackLink fallback={pipelinePath} label="Back to pipeline" />
    {result.isPending && <TableCardSkeleton />}
    {result.error && <ErrorNotice error={result.error} retry={() => void result.refetch()} />}
    {row && <>
      <PageIntro title={row.name} description={row.title} actions={<div className="flex flex-wrap gap-2">
        <Button variant="outline" render={<Link href={withReturn(workspacePath + "/cvs/" + row.resume_revision_id, controls.here)} />}>Open CV</Button>
        <Button variant="outline" render={<Link href={withReturn(workspacePath + "/jds/" + row.opening_id, controls.here)} />}>Open JD</Button>
        {row.screening_id && <Button render={<Link href={withReturn(screeningPath + row.screening_id, controls.here)} />}>
          <ClipboardCheck size={16} /> Screening
        </Button>}
      </div>} />
      <section className="space-y-4 rounded-xl border bg-card p-5">
        <h2 className="font-semibold">{steps.find(([key]) => key === row.step)?.[1]}</h2>
        {row.attention && <p className="text-sm font-medium text-amber-600 dark:text-amber-400">{row.attention}</p>}
        {notice && <p role="status" className="text-sm">{notice}</p>}
        {!action && error && <ErrorNotice error={error} />}
        {row.step !== "closed" && <div className="flex flex-wrap gap-2">
          {(row.step === "shortlisted" && !row.screening_id || row.attention === "Invite expired") &&
            <Button loading={!action && saving} onClick={() => void screeningAction("invite")}>
              {row.attention === "Invite expired" ? "Send new link" : "Send screening invite"}
            </Button>}
          {row.step === "waiting" && row.screening_id && row.mail_test_mode &&
            <Button variant="outline" onClick={() => void testLink(row.screening_id!)}>Open test booking link</Button>}
          {row.step === "scheduled" && row.ai_calls_enabled &&
            <Button loading={!action && saving} onClick={() => void screeningAction("start-ai")}>Start AI screening</Button>}
          <Button variant="outline" onClick={() => setAction("log_call")}><PhoneCall size={16} /> Log human call</Button>
          {row.step !== "interview" && <Button variant="outline" onClick={() => setAction("interview")}>Move to human interview</Button>}
          <Button variant="outline" onClick={() => setAction("reject")}>Reject application</Button>
        </div>}
        {action && <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <label className="block text-sm font-medium">{action === "log_call" ? "Call notes" : "Reason for this decision"}
            <Textarea className="mt-2" required maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
          {error && <ErrorNotice error={error} />}
          <div className="flex gap-2">
            <Button type="submit" loading={saving} disabled={!note.trim()}>Save</Button>
            <Button variant="outline" type="button" disabled={saving} onClick={() => { setAction(undefined); setError(undefined); }}>Cancel</Button>
          </div>
        </form>}
      </section>
      <section className="space-y-3 rounded-xl border bg-card p-5">
        <h2 className="font-semibold">Application timeline</h2>
        {row.events.length ? <ul className="divide-y">{row.events.map((event) => <li key={event.id} className="py-3">
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <strong>{eventLabel[event.after_data.action ?? event.after_data.decision ?? ""] ?? "Recruiter decision"}</strong>
            <time className="text-muted-foreground" dateTime={event.occurred_at}>{displayTime(event.occurred_at)}</time>
          </div>
          {event.reason && <p className="mt-1 whitespace-pre-wrap text-sm">{event.reason}</p>}
        </li>)}</ul> : <p className="text-sm text-muted-foreground">Recruiter decisions and call notes will appear here.</p>}
      </section>
    </>}
  </section>;
}
