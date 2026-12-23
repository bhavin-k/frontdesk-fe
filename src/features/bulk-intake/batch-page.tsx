"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowUpRight, FileText, LoaderCircle } from "lucide-react";
import { api } from "@/features/recruitment/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useBusiness } from "@/features/dashboard/business-context";
import { ErrorNotice, PageIntro, useResource } from "@/features/dashboard/ui";
import { uploadRow } from "./bulk-intake-page";
import { activeFiles, DocumentStatus } from "./document-status";
import { withReturn } from "./list-controls";
import { ResultRowsSkeleton } from "./loading-skeletons";
import { ProgressCard } from "./progress-card";
import type { Batch, BatchFile } from "./types";
import { RunStatus, usePhase2Summary, useRefreshPhase2, workspacePath } from "./workspace";

const issues = new Set(["failed", "rejected"]);
const review = new Set(["draft", "identity_review", "needs_review"]);

export function BatchPage({ batchId }: { batchId: string }) {
  const refresh = useRefreshPhase2();
  const summary = usePhase2Summary(true);
  const batch = useResource<Batch>("/phase2/batches/" + batchId, {
    poll: (data) => data?.files.some((file) => activeFiles.has(file.status)) ? 3000 : false,
  });
  const files = batch.data?.files ?? [];
  const pending = files.filter((file) => activeFiles.has(file.status));
  const waiting = files.filter((file) => file.status === "awaiting_upload").length;
  const reviewing = files.filter((file) => review.has(file.status)).length;
  const problems = files.filter((file) => issues.has(file.status)).length;
  const complete = files.length - pending.length - waiting;
  const runs = summary.data?.runs.filter((run) => files.some((file) => run.kind === "cv"
    ? file.revision_id === run.revision_id : file.opening_id === run.opening_id));
  return <section className="space-y-5">
    <PageIntro title={batch.data?.kind === "jd" ? "JD batch" : batch.data?.kind === "cv" ? "CV batch" : "Batch progress"}
      actions={<Button variant="outline" render={<Link href={workspacePath} />}>Back to intake</Button>} />
    {batch.isPending && <div className="overflow-hidden rounded-xl border bg-card">
      <ResultRowsSkeleton label="Loading batch files" columns={3} />
    </div>}
    {batch.error && <ErrorNotice error={batch.error} retrying={batch.isFetching} retry={() => void batch.refetch()} />}
    {batch.data && <>
      <ProgressCard done={complete} total={files.length} active={pending.length > 0}
        title={pending.length ? "Processing batch" : waiting ? "Upload incomplete" : "Batch processed"}
        hint={[complete + " of " + files.length + " processed", pending.length && pending.length + " processing",
          waiting && waiting + " awaiting upload", reviewing && reviewing + " to review", problems && problems + " with issues"].filter(Boolean).join(" · ")} />
      <ul className="divide-y overflow-hidden rounded-xl border bg-card" aria-label="Files in this batch">
        {files.map((file) => <FileRow key={file.id} file={file} batch={batchId} refresh={async () => {
          await batch.refetch();
          refresh();
        }} />)}
      </ul>
      {!!runs?.length && <div className="grid gap-3 lg:grid-cols-2">{runs.map((run) => <RunStatus key={run.id} run={run} />)}</div>}
    </>}
  </section>;
}

function FileRow({ file, batch, refresh }: { file: BatchFile; batch: string; refresh: () => Promise<void> }) {
  const { t } = useTranslation("dashboard");
  const { base } = useBusiness();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error>();
  const details = file.duplicate_revision_id ? "/dashboard/candidates/" + file.duplicate_revision_id + "?view=uploaded"
    : file.opening_id ? "/dashboard/openings/" + file.opening_id + "?view=uploaded"
    : file.revision_id && file.status !== "identity_review"
      ? "/dashboard/candidates/" + file.revision_id + "?view=uploaded" : workspacePath + "/files/" + file.id;
  const canOpen = file.has_asset !== false && !["awaiting_upload", "queued", "deleted"].includes(file.status);
  const label = file.duplicate_revision_id ? "Open existing candidate" : file.status === "identity_review" ? "Confirm CV" : file.opening_id ? "Open JD" : "Open file";

  async function execute(action: () => Promise<unknown>) {
    setBusy(true);
    setError(undefined);
    try {
      await action();
      await refresh();
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setBusy(false);
    }
  }

  return <li className="space-y-3 p-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <FileText size={18} className="shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0"><strong className="block break-all text-sm">{file.name}</strong>
          {file.code && <p className="text-xs text-muted-foreground">{t("phase2.codes." + file.code, { defaultValue: "This file needs attention." })}</p>}
          {file.contact_needed && <p className="text-xs text-muted-foreground">Contact details needed before outreach</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <DocumentStatus status={file.status} />
        {base && file.retryable && <Button size="sm" variant="outline" className="min-w-16" loading={busy}
          loadingLabel="Retrying file" onClick={() => void execute(
          () => api(base + "/phase2/files/" + file.id + "/retry", { method: "POST", body: "{}" }),
        )}>Retry</Button>}
        {canOpen && <Button size="sm" variant="ghost" render={<Link href={withReturn(details, workspacePath + "/" + batch)} />}>
          {label} <ArrowUpRight size={14} aria-hidden="true" />
        </Button>}
      </div>
    </div>
    {base && file.status === "awaiting_upload" && <Input type="file" accept=".pdf,.docx" disabled={busy}
      aria-label={t("phase2.resumeUpload", { name: file.name })} onChange={(event) => {
        const selected = event.target.files?.[0];
        if (selected) void execute(() => uploadRow(base, batch, file.id, selected));
        event.target.value = "";
      }} />}
    {busy && file.status === "awaiting_upload" && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
      <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden="true" /> Uploading file…
    </p>}
    {error && <ErrorNotice error={error} />}
  </li>;
}
