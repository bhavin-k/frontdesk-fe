"use client";

import Link from "next/link";
import { ArrowUpRight, FileText, Users } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState, ErrorNotice, PageIntro, useResource } from "@/features/dashboard/ui";
import { displayTime } from "@/features/recruitment/api";
import { DocumentActions } from "./document-actions";
import { activeFiles, DocumentStatus } from "./document-status";
import { Pagination, SearchBox, SelectFilter, useListControls, withReturn } from "./list-controls";
import { ResultRowsSkeleton } from "./loading-skeletons";
import type { IntakeKind, Paged } from "./types";
import { activeRuns, matchRunLink, matchRunResult, usePhase2Summary, workspacePath } from "./workspace";

export const families = [
  ["frontend", "Frontend"], ["backend", "Backend"], ["full_stack", "Full stack"],
  ["qa_testing", "QA and testing"], ["cloud_devops", "Cloud and DevOps"],
  ["data_ai", "Data and AI"], ["other", "Other"],
] as const;

type Row = {
  id: string;
  name: string;
  revision_id: string | null;
  filename?: string;
  title?: string | null;
  category?: string;
  status: string;
  has_draft?: boolean;
  indexed?: boolean;
  deletion_status?: string | null;
  date_added: string;
  accepted?: { title: string; opening_id: string }[];
};
type Catalog = Paged<Row> & { categories?: { category: string; total: number }[] };

const statusOptions = {
  jd: [["draft", "Drafts"], ["published", "Published"], ["closed", "Closed"]],
  cv: [["identity_review", "Confirm identity"], ["ready", "Ready"], ["matching", "Matching"],
    ["processing", "Processing"], ["failed", "Failed"], ["rejected", "Rejected"], ["needs_review", "Needs review"]],
};

export function CatalogPage({ kind, archived = false }: { kind: IntakeKind; archived?: boolean }) {
  const jobs = kind === "jd";
  const summary = usePhase2Summary();
  const controls = useListControls();
  const q = controls.params.get("q") ?? "";
  const status = archived ? "archived" : controls.params.get("status") ?? "";
  const category = controls.params.get("category") ?? "";
  const order = controls.params.get("order") ?? "date:desc";
  const query = controls.query("date:desc");
  if (q) query.set("q", q);
  if (status) query.set("status", status);
  if (jobs && category) query.set("category", category);
  const data = useResource<Catalog>("/phase2/" + (jobs ? "jds?" : "cvs?") + query, {
    poll: (catalog) => Boolean(catalog?.items.some((item) =>
      item.deletion_status === "queued" || item.deletion_status === "leased" ||
      (!jobs && activeFiles.has(item.status)))),
  });
  const counts = new Map(data.data?.categories?.map((item) => [item.category, item.total]));
  const runs = new Map(summary.data?.runs.filter((run) => run.kind === "cv").reverse()
    .map((run) => [run.revision_id, run]));
  return (
    <section className="space-y-5">
      {archived ? <PageIntro
        title="Archive"
        description="Browse archived CVs and job descriptions. Documents linked to hiring history stay available here."
        actions={<nav aria-label="Archived document type" className="flex gap-2">
          <Link href={workspacePath + "/archive"} aria-current={!jobs ? "page" : undefined}
            className={buttonVariants({ variant: jobs ? "outline" : "default" })}>CVs</Link>
          <Link href={workspacePath + "/archive?kind=jd"} aria-current={jobs ? "page" : undefined}
            className={buttonVariants({ variant: jobs ? "default" : "outline" })}>JDs</Link>
        </nav>}
      /> : <PageIntro title={jobs ? "Openings" : "Candidates"}
        description={jobs ? "Find openings by category and view their job descriptions." : "Find candidates, open their CVs, and see which openings they match."}
        actions={<div className="flex flex-wrap gap-2">
          <Link href={workspacePath + "?kind=" + kind} className={buttonVariants({ variant: jobs ? "outline" : "default" })}>
            {jobs ? "Upload JDs" : "Upload CVs"}
          </Link>
          {jobs && <Link href="/dashboard/openings/new" className={buttonVariants()}>Create opening</Link>}
        </div>} />}
      {jobs && <div className="flex flex-wrap gap-2" role="group" aria-label="Job categories">
        {[["", "All categories"] as const, ...families].map(([key, label]) =>
          <Button key={key} size="sm" variant={category === key ? "default" : "outline"}
            aria-pressed={category === key} onClick={() => controls.change({ category: key })}>
            {label}{counts.has(key) && <span className="opacity-80">{counts.get(key)}</span>}
          </Button>)}
      </div>}
      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap gap-3 p-4">
          <SearchBox value={q} label={jobs ? "Search titles, roles, or skills" : "Search names, roles, or skills"}
            onChange={(value) => controls.change({ q: value })} />
          {!archived && <SelectFilter label="Status" value={status} onChange={(value) => controls.change({ status: value })}>
            <option value="">All statuses</option>
            {statusOptions[kind].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </SelectFilter>}
          <SelectFilter label="Sort by" value={order} onChange={(value) => controls.change({ order: value })}>
            <option value="date:desc">Newest added</option><option value="date:asc">Oldest added</option>
            <option value="name:asc">Name A–Z</option><option value="name:desc">Name Z–A</option>
            {jobs && <option value="updated:desc">Recently updated</option>}
          </SelectFilter>
        </div>
        {data.error && <div className="p-4"><ErrorNotice error={data.error} retrying={data.isFetching} retry={() => void data.refetch()} /></div>}
        {data.isPending && <ResultRowsSkeleton columns={5} label={jobs ? "Loading job descriptions" : "Loading candidate CVs"} />}
        {data.data && (data.data.items.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-y bg-muted/40 text-xs text-muted-foreground">
                <tr><th scope="col" className="px-4 py-3">{jobs ? "Job title" : "Candidate"}</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">{jobs ? "Category" : "Shortlisted for"}</th>
                  <th scope="col" className="px-4 py-3">Added</th>
                  <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody className="divide-y">
                {data.data.items.map((item) => {
                  const path = !archived && item.revision_id ? (jobs
                    ? "/dashboard/openings/" + item.id + "?view=uploaded"
                    : "/dashboard/candidates/" + item.revision_id + "?view=uploaded")
                    : workspacePath + (item.revision_id ? (jobs ? "/jds/" + item.id : "/cvs/" + item.revision_id)
                      : "/files/" + item.id);
                  const run = !jobs && item.revision_id ? runs.get(item.revision_id) : undefined;
                  const matchStatus = run && (matchRunResult(run) ??
                    (run.status === "complete" ? "Matching complete" : run.status === "failed" ? "Matching failed" :
                      activeRuns.has(run.status) ? "Matching in progress" : undefined));
                  return <tr className="hover:bg-muted/30" key={item.id}>
                    <td className="min-w-48 px-4 py-3">
                      <Link className="inline-flex items-center gap-1.5 font-medium hover:underline"
                        href={withReturn(path, controls.here)}>
                        {item.name} <ArrowUpRight size={14} className="shrink-0 text-muted-foreground" aria-hidden="true" />
                      </Link>
                      {!jobs && item.filename !== item.name && <p className="text-xs text-muted-foreground">{item.title || item.filename}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <DocumentStatus status={item.has_draft ? "draft_update" : item.status} />
                      {archived && item.deletion_status === "failed" && <p className="mt-1 text-xs text-destructive">Deletion failed. Try again.</p>}
                      {archived && (item.deletion_status === "queued" || item.deletion_status === "leased") &&
                        <p role="status" className="mt-1 text-xs text-muted-foreground">Deleting…</p>}
                      {!archived && run && matchStatus && <Link className="mt-1 block text-xs text-muted-foreground hover:underline"
                        href={matchRunLink(run)}>{matchStatus}</Link>}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {jobs ? families.find(([key]) => key === item.category)?.[1] ?? "Other" :
                        item.accepted?.length ? item.accepted.map((job) => job.title).join(", ") : "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground"><time dateTime={item.date_added}>{displayTime(item.date_added)}</time></td>
                    <td className="px-4 py-3 text-right">
                      <DocumentActions id={item.id} kind={kind} name={item.name}
                        archived={archived} revision={item.revision_id}
                        deleting={item.deletion_status === "queued" || item.deletion_status === "leased"}
                        canRematch={Boolean(item.indexed && !activeFiles.has(item.status) &&
                          !(run && activeRuns.has(run.status)))} />
                    </td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        ) : <EmptyState title={archived ? (jobs ? "No archived JDs" : "No archived CVs") : jobs ? "No JDs found" : "No CVs found"}
          icon={jobs ? <FileText /> : <Users />}
          description={q || (!archived && status) || category ? "Try a different search or clear the filters."
            : archived ? "Documents you archive will appear here." : "Uploaded documents will appear here."}
          action={(q || (!archived && status) || category) &&
            <Button variant="outline" onClick={() => controls.change({ q: "", status: "", category: "" })}>Clear filters</Button>} />)}
        {data.data && <Pagination total={data.data.total} page={controls.page} size={controls.size}
          onPage={(page) => controls.change({ page: String(page) })} />}
      </div>
    </section>
  );
}
