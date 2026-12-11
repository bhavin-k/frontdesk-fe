"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowUpRight, ClipboardCheck, FileText, UploadCloud, Users } from "lucide-react";
import { api, displayTime } from "@/features/recruitment/api";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useBusiness } from "@/features/dashboard/business-context";
import { ErrorNotice, PageIntro, useResource } from "@/features/dashboard/ui";
import { Pagination, useListControls } from "./list-controls";
import { ResultRowsSkeleton } from "./loading-skeletons";
import { ProgressCard } from "./progress-card";
import type { Batch, IntakeKind, Paged } from "./types";
import { matchQueue, usePhase2Summary, useRefreshPhase2, workspacePath } from "./workspace";

const maxFiles = 30;
const maxBytes = 10 * 1024 * 1024;
type RecentBatch = { id: string; kind: IntakeKind; file_count: number; occurred_at: string };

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
  return <section className="space-y-5">
    <PageIntro title="Document intake" description="Upload CVs and job descriptions, then track each file through review." />
    <IntakeMetrics />
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
      <IntakeForm key={kind} kind={kind} />
      <RecentBatches />
    </div>
  </section>;
}

function IntakeMetrics() {
  const summary = usePhase2Summary();
  const counts = summary.data;
  return <div className="grid gap-3 sm:grid-cols-3">
    {[
      { label: "JD drafts", count: counts?.jd_drafts, href: workspacePath + "/jds?status=draft", Icon: FileText },
      { label: "CVs to confirm", count: counts?.cv_confirmations, href: workspacePath + "/cvs?status=identity_review", Icon: Users },
      { label: "Matches ready for HR", count: counts?.ready_for_hr, href: matchQueue(), Icon: ClipboardCheck },
    ].map(({ label, count, href, Icon }) => <Link key={label} href={href}
      className="group flex items-start gap-3 rounded-xl border bg-card p-4 hover:border-primary focus-visible:outline-2 focus-visible:outline-primary">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Icon size={17} aria-hidden="true" /></span>
      <div className="flex-1">
        <p className="text-sm text-muted-foreground">{label}</p>
        <div className="flex h-7 items-center">
          {summary.isPending ? <Skeleton role="status" aria-label="Loading count" className="h-5 w-8 motion-reduce:animate-none" />
            : <p className="text-xl font-semibold tabular-nums">{count ?? "—"}</p>}
        </div>
      </div>
      <ArrowUpRight size={15} className="text-muted-foreground group-hover:text-primary" aria-hidden="true" />
    </Link>)}
  </div>;
}

function IntakeForm({ kind }: { kind: IntakeKind }) {
  const { t } = useTranslation("dashboard");
  const { base } = useBusiness();
  const router = useRouter();
  const controls = useListControls();
  const refresh = useRefreshPhase2();
  const [files, setFiles] = useState<File[]>([]);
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
    if (selected.length > maxFiles || invalid) {
      setFiles([]);
      setError(new Error(invalid ? invalid.name + " must be a non-empty PDF or DOCX up to 10 MB." : t("phase2.tooMany")));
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
          id, kind, files: files.map(({ name, size }) => ({ name, size })),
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
      <div className="flex flex-wrap gap-2">
        {(["cv", "jd"] as const).map((type) => <Button key={type} variant={type === kind ? "default" : "outline"}
          aria-pressed={type === kind} disabled={busy}
          onClick={() => controls.change({ kind: type === "cv" ? "" : type })}>
          {type === "cv" ? "Upload CVs" : "Upload JDs"}
        </Button>)}
      </div>
      <div className="relative rounded-xl border border-dashed border-primary/40 bg-primary/5 p-5 text-center sm:p-7"
        onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          select(Array.from(event.dataTransfer.files));
        }}>
        <UploadCloud className="mx-auto mb-3 text-primary" size={28} aria-hidden="true" />
        <p className="font-semibold">Drop {kind === "cv" ? "CVs" : "JDs"} here or choose files</p>
        <p id="upload-limit" className="mt-1 text-sm text-muted-foreground">PDF or DOCX · up to 30 files · 10 MB each</p>
        <label className="mt-4 inline-flex cursor-pointer rounded-md border bg-background px-3 py-2 text-sm font-medium focus-within:ring-2 focus-within:ring-primary">
          Choose files
          <input className="sr-only" type="file" multiple accept=".pdf,.docx" aria-describedby="upload-limit"
            disabled={busy || !base} onChange={(event) => {
              select(Array.from(event.target.files ?? []));
              event.target.value = "";
            }} />
        </label>
      </div>
      {!!files.length && <ul className="max-h-48 divide-y overflow-auto rounded-lg border text-sm">
        {files.map((file, index) => <li key={index} className="flex items-center gap-2 p-2.5">
          <FileText size={15} className="shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="break-all">{file.name}</span>
        </li>)}
      </ul>}
      {error && <ErrorNotice error={error} />}
      <div className="flex flex-wrap gap-2">
        <Button className="min-w-40" disabled={!base || !files.length} loading={busy} loadingLabel="Uploading documents"
          onClick={() => void submit()}>
          {batchId ? "Retry missing uploads" : files.length ? `Start batch · ${files.length} files` : "Start batch"}
        </Button>
        {batchId && !busy && <Button variant="outline" render={<Link href={workspacePath + "/" + batchId} />}>View batch</Button>}
      </div>
    </div>
    {busy && <ProgressCard active done={progress} total={files.length} title="Uploading documents"
      hint={`${progress} of ${files.length} attempted · ${stored} received`} />}
  </div>;
}

function RecentBatches() {
  const controls = useListControls();
  const batches = useResource<Paged<RecentBatch>>("/phase2/batches?" + controls.query());
  return <section className="overflow-hidden rounded-xl border bg-card">
    <div className="border-b px-4 py-3"><h2 className="font-semibold">Recent batches</h2></div>
    {batches.isPending && <ResultRowsSkeleton label="Loading recent batches" columns={2} rows={3} />}
    {batches.error && <div className="p-4"><ErrorNotice error={batches.error} retrying={batches.isFetching} retry={() => void batches.refetch()} /></div>}
    {batches.data && (batches.data.items.length ? <ul className="divide-y">
      {batches.data.items.map((batch) => <li key={batch.id}>
        <Link className="flex items-center gap-3 p-4 hover:bg-muted/40" href={workspacePath + "/" + batch.id}>
          <FileText size={16} className="shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0 flex-1"><strong className="block text-sm">{batch.kind === "cv" ? "CV batch" : "JD batch"}</strong>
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
