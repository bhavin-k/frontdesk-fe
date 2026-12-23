"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowUpRight, ClipboardCheck, FileText, Mail, UploadCloud, Users } from "lucide-react";
import { api, displayTime } from "@/features/recruitment/api";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useBusiness } from "@/features/dashboard/business-context";
import { ErrorNotice, PageIntro, useResource } from "@/features/dashboard/ui";
import { Pagination, useListControls } from "./list-controls";
import { ResultRowsSkeleton } from "./loading-skeletons";
import { ProgressCard } from "./progress-card";
import { scoreBands, type Batch, type IntakeKind, type Paged, type WorkspaceSummary } from "./types";
import { matchQueue, useEmailApplications, usePhase2Summary, useRefreshPhase2, workspacePath } from "./workspace";

const maxFiles = 30;
const maxBytes = 10 * 1024 * 1024;
type RecentBatch = { id: string; kind: IntakeKind; file_count: number; occurred_at: string; source?: string };

export async function uploadRow(base: string, batchId: string, rowId: string, file: File) {
  const form = new FormData();
  form.set("file", file);
  return api<Batch>(base + "/phase2/batches/" + batchId + "/files/" + rowId, {
    method: "POST", body: form,
  });
}

export function BulkIntakePage() {
  const params = useSearchParams();
  const kind = params.get("kind") === "jd" ? "jd" : "cv";
  const opening = kind === "jd" ? params.get("opening") : null;
  return <section className="space-y-5">
    <PageIntro title={opening ? "Replace job description" : "Uploads"}
      description="Frontdesk reads and matches your documents automatically." />
    <IntakeMetrics />
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
      <IntakeForm key={kind + (opening ?? "")} kind={kind} opening={opening} />
      <div className="space-y-5">
        <RecentBatches />
        <EmailApplications />
      </div>
    </div>
  </section>;
}

function IntakeMetrics() {
  const summary = usePhase2Summary(true);
  const counts = summary.data;
  const aboveThreshold = matchQueue(undefined, undefined, "history") + "&score_band=75-100";
  return <div className="space-y-3">
    <div className="grid gap-3 sm:grid-cols-3">
    {[
      { label: "Total JDs", count: counts?.total_jds, href: "/dashboard/openings", Icon: FileText },
      { label: "Total CVs", count: counts?.total_cvs, href: "/dashboard/candidates", Icon: Users },
      { label: "CVs above 75%", count: counts?.cvs_above_threshold, href: aboveThreshold, Icon: ClipboardCheck },
    ].map(({ label, count, href, Icon }) => <Link key={label} href={href}
      className="group flex items-start gap-3 rounded-xl border bg-card p-4 hover:border-primary focus-visible:outline-2 focus-visible:outline-primary">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Icon size={17} aria-hidden="true" /></span>
      <div className="flex-1">
        <p className="text-sm text-muted-foreground">{label}</p>
        <div className="flex h-7 items-center">
          {summary.isPending ? <Skeleton role="status" aria-label="Loading count" className="h-5 w-8 motion-reduce:animate-none" />
            : <p className="text-xl font-semibold tabular-nums">{count ?? "â€”"}</p>}
        </div>
      </div>
      <ArrowUpRight size={15} className="text-muted-foreground group-hover:text-primary" aria-hidden="true" />
    </Link>)}
    </div>
    {summary.error && <ErrorNotice error={summary.error} retry={() => void summary.refetch()} />}
    {summary.isPending ? <Skeleton className="h-48 rounded-xl" /> : counts && <MatchDistribution counts={counts} />}
  </div>;
}

function MatchDistribution({ counts }: { counts: WorkspaceSummary }) {
  const bands = scoreBands.map(([id, label]) => ({ id, label, count: counts.score_bands?.[id] ?? 0 }));
  const highest = Math.max(1, ...bands.map(band => band.count));
  const interval = Math.max(1, Math.ceil(highest / 3));
  const max = interval * 3;
  return <section className="rounded-xl border bg-card p-4 sm:p-5">
    <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 className="font-semibold">Match score distribution</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">Highest current match per CV · select a range to view matches</p>
      </div>
      <span className="rounded-md bg-muted px-2.5 py-1 text-xs font-medium tabular-nums">{bands.reduce((sum, band) => sum + band.count, 0)} scored CVs</span>
    </div>
    <div className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-2">
      <div className="flex h-28 flex-col justify-between text-right text-[11px] leading-none tabular-nums text-muted-foreground" aria-label="Number of CVs">
        {[max, interval * 2, interval, 0].map(tick => <span key={tick}>{tick}</span>)}
      </div>
      <div className="relative grid h-28 grid-cols-4 items-end gap-2 sm:gap-8">
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden="true">
          {[0, 1, 2, 3].map(line => <div key={line} className="border-t border-dashed border-border" />)}
        </div>
        {bands.map((band, index) => <Link key={band.id}
          href={matchQueue(undefined, undefined, "history") + "&score_band=" + band.id}
          title={`${band.label} · ${band.count} CVs`}
          aria-label={`View ${band.count} CVs with match scores ${band.label}`}
          className="group relative flex h-full flex-col items-center justify-end rounded-md focus-visible:outline-2 focus-visible:outline-ring">
          <div className="relative flex w-full max-w-28 items-center justify-center rounded-t-md transition-colors"
            style={{ height: Math.max(2, band.count / max * 100) + "%" }}
            aria-hidden="true">
            <span className={`absolute inset-0 rounded-t-md ${["bg-slate-400/65 group-hover:bg-slate-400", "bg-sky-500/55 group-hover:bg-sky-500", "bg-amber-500/65 group-hover:bg-amber-500", "bg-emerald-500/75 group-hover:bg-emerald-500"][index]}`} />
            <span className="absolute -top-5 text-xs font-semibold tabular-nums text-foreground">{band.count}</span>
          </div>
        </Link>)}
      </div>
      <span className="mt-2 text-right text-[10px] text-muted-foreground">CVs</span>
      <div className="mt-2 grid grid-cols-4 gap-2 text-center text-[11px] font-medium text-muted-foreground sm:gap-8">
        {bands.map(band => <span key={band.id}>{band.label}</span>)}
      </div>
    </div>
  </section>;
}

function IntakeForm({ kind, opening }: { kind: IntakeKind; opening: string | null }) {
  const { t } = useTranslation("dashboard");
  const { base } = useBusiness();
  const router = useRouter();
  const controls = useListControls();
  const refresh = useRefreshPhase2();
  const [files, setFiles] = useState<File[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [progress, setProgress] = useState<number>();
  const [stored, setStored] = useState(0);
  const [error, setError] = useState<Error>();
  const [batchId, setBatchId] = useState<string>();
  const busy = progress !== undefined;

  function select(selected: File[]) {
    if (busy || !base) return;
    const invalid = selected.find((file) => !/\.(pdf|docx)$/i.test(file.name) || !file.size || file.size > maxBytes);
    setBatchId(undefined);
    setStored(0);
    setNotes([]);
    if ((opening && selected.length > 1) || selected.length > maxFiles || invalid) {
      setFiles([]);
      const limit = opening ? "Choose one replacement job description." : t("phase2.tooMany");
      setError(new Error(invalid ? invalid.name + " must be a non-empty PDF or DOCX up to 10 MB." : limit));
    } else {
      setFiles(selected);
      setError(undefined);
    }
  }

  async function submit() {
    if (!base || busy || !files.length) return;
    const id = batchId ?? crypto.randomUUID();
    setBatchId(id);
    setProgress(0);
    setStored(0);
    setError(undefined);
    try {
      const batch = await api<Batch>(base + "/phase2/batches", {
        method: "POST", body: JSON.stringify({
          id, kind, ...(opening ? { opening_id: opening } : {}),
          files: files.map(({ name, size }, index) => ({
            name, size, ...(notes[index]?.trim() ? { additional_details: notes[index].trim() } : {}),
          })),
        }),
      });
      let uploaded = 0;
      for (const [index, row] of batch.files.entries()) {
        try {
          if (row.status === "awaiting_upload") await uploadRow(base, batch.id, row.id, files[index]);
          setStored(++uploaded);
        } catch (cause) {
          setError(cause as Error);
        }
        setProgress(index + 1);
      }
      refresh();
      if (uploaded === files.length) router.push(workspacePath + "/" + batch.id);
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setProgress(undefined);
    }
  }

  return <div className="space-y-4">
    <div className="space-y-4 rounded-xl border bg-card p-5">
      {!opening && <div className="flex flex-wrap gap-2">
        {(["cv", "jd"] as const).map((type) => <Button key={type} variant={type === kind ? "default" : "outline"}
          aria-pressed={type === kind} disabled={busy}
          onClick={() => controls.change({ kind: type === "cv" ? "" : type })}>
          {type === "cv" ? "Upload CVs" : "Upload JDs"}
        </Button>)}
      </div>}
      <div className="relative rounded-xl border border-dashed border-primary/40 bg-primary/5 p-5 text-center sm:p-7"
        onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          select(Array.from(event.dataTransfer.files));
        }}>
        <UploadCloud className="mx-auto mb-3 text-primary" size={28} aria-hidden="true" />
        <p className="font-semibold">Drop {kind === "cv" ? "CVs" : "JDs"} here or choose files</p>
        <p id="upload-limit" className="mt-1 text-sm text-muted-foreground">PDF or DOCX Â· up to 30 files Â· 10 MB each</p>
        <label className="mt-4 inline-flex cursor-pointer rounded-md border bg-background px-3 py-2 text-sm font-medium focus-within:ring-2 focus-within:ring-primary">
          Choose files
          <input className="sr-only" type="file" multiple={!opening} accept=".pdf,.docx" aria-describedby="upload-limit"
            disabled={busy || !base} onChange={(event) => {
              select(Array.from(event.target.files ?? []));
              event.target.value = "";
            }} />
        </label>
      </div>
      {!!files.length && <ul className="max-h-96 divide-y overflow-auto rounded-lg border text-sm">
        {files.map((file, index) => <li key={index} className="space-y-2 p-3">
          <div className="flex items-center gap-2">
            <FileText size={15} className="shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="break-all">{file.name}</span>
          </div>
          {<label htmlFor={`document-notes-${index}`} className="block text-sm font-medium">{kind === "cv" ? "Candidate notes (optional)" : "Additional job details (optional)"}
            <Textarea id={`document-notes-${index}`} className="mt-1" rows={2} maxLength={4000} disabled={busy || Boolean(batchId)}
              placeholder="Add hiring context for this job description"
              value={notes[index] ?? ""} onChange={(event) => {
                const value = event.target.value;
                setNotes((current) => Object.assign([...current], { [index]: value }));
              }} />
          </label>}
        </li>)}
      </ul>}
      {error && <ErrorNotice error={error} />}
      <div className="flex flex-wrap gap-2">
        <Button className="min-w-40" disabled={!base || !files.length} loading={busy} loadingLabel="Uploading documents"
          onClick={() => void submit()}>
          {batchId ? "Retry missing uploads" : files.length ? `Start batch Â· ${files.length} files` : "Start batch"}
        </Button>
        {batchId && !busy && <Button variant="outline" render={<Link href={workspacePath + "/" + batchId} />}>View batch</Button>}
      </div>
    </div>
    {busy && <ProgressCard active done={progress} total={files.length} title="Uploading documents"
      hint={`${progress} of ${files.length} attempted Â· ${stored} received`} />}
  </div>;
}

function RecentBatches() {
  const controls = useListControls();
  const batches = useResource<Paged<RecentBatch>>("/phase2/batches?" + controls.query(), { poll: 15000 });
  return <section className="overflow-hidden rounded-xl border bg-card">
    <div className="border-b px-4 py-3"><h2 className="font-semibold">Recent batches</h2></div>
    {batches.isPending && <ResultRowsSkeleton label="Loading recent batches" columns={2} rows={3} />}
    {batches.error && <div className="p-4"><ErrorNotice error={batches.error} retrying={batches.isFetching} retry={() => void batches.refetch()} /></div>}
    {batches.data && (batches.data.items.length ? <ul className="divide-y">
      {batches.data.items.map((batch) => <li key={batch.id}>
        <Link className="flex items-center gap-3 p-4 hover:bg-muted/40" href={workspacePath + "/" + batch.id}>
          <FileText size={16} className="shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0 flex-1"><strong className="block text-sm">{batch.source === "email" ? "Email CV intake" : batch.kind === "cv" ? "CV batch" : "JD batch"}</strong>
            <time dateTime={batch.occurred_at} className="text-xs text-muted-foreground">{displayTime(batch.occurred_at)}</time></span>
          <span className="text-sm text-muted-foreground">{batch.file_count} {batch.file_count === 1 ? "file" : "files"}</span>
          <ArrowUpRight size={15} className="text-muted-foreground" aria-hidden="true" />
        </Link>
      </li>)}
    </ul> : <p className="p-4 text-sm text-muted-foreground">Your uploaded batches will appear here.</p>)}
    {!!batches.data?.total && <Pagination total={batches.data.total} page={controls.page} size={controls.size}
      onPage={(page) => controls.change({ page: String(page) })} />}
  </section>;
}

function EmailApplications() {
  const emails = useEmailApplications();
  return <section className="overflow-hidden rounded-xl border bg-card">
    <div className="flex items-center gap-2 border-b px-4 py-3"><Mail size={17} /><h2 className="font-semibold">Email applications</h2></div>
    {emails.isPending && <ResultRowsSkeleton label="Loading email applications" columns={2} rows={2} />}
    {emails.error && <div className="p-4"><ErrorNotice error={emails.error} retry={() => void emails.refetch()} /></div>}
    {emails.data && (emails.data.items.length ? <ul className="divide-y">
      {emails.data.items.map((email) => <li key={email.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0 flex-1">
          <strong className="block break-words text-sm">{email.subject || "Application email"}</strong>
          <div className="break-all text-xs text-muted-foreground">{email.from_address}</div>
          <time className="text-xs text-muted-foreground" dateTime={email.received_at}>{displayTime(email.received_at)}</time>
        </div>
        {email.batch_id ? <Link className="text-sm font-medium hover:underline" href={workspacePath + "/" + email.batch_id}>View batch</Link>
          : <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            {email.intent === "suspicious" ? "Suspicious instructions" : email.intent === "uncertain" ? "Needs review" : "CV missing"}
          </span>}
      </li>)}
    </ul> : <p className="p-4 text-sm text-muted-foreground">New applications from connected recruiting inboxes will appear here.</p>)}
  </section>;
}
