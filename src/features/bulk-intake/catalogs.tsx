"use client";

import Link from "next/link";
import { ArrowUpRight, BriefcaseBusiness, FileText, Files, Mail, Plus, Users } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState, ErrorNotice, PageIntro, useResource } from "@/features/dashboard/ui";
import { displayTime } from "@/features/recruitment/api";
import { DocumentActions } from "./document-actions";
import { activeFiles, DocumentStatus } from "./document-status";
import { Pagination, SearchBox, SelectFilter, useListControls, withReturn } from "./list-controls";
import { ResultRowsSkeleton } from "./loading-skeletons";
import { OpeningMetrics } from "./opening-metrics";
import { cn } from "@/lib/utils";
import { formatExperience } from "@/lib/locale";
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
  missing_details?: string[];
  pipeline_counts?: Record<string, number>;
  minimum_months?: number | null;
  skills?: string[];
  source?: string;
  city?: string | null;
  state?: string | null;
};
type Catalog = Paged<Row> & { categories?: { category: string; total: number }[]; statuses?: Record<string, number> };

const statusOptions = {
  cv: [["identity_review", "Confirm identity"], ["ready", "Ready"], ["matching", "Matching"],
    ["processing", "Processing"], ["failed", "Failed"], ["rejected", "Rejected"], ["needs_review", "Needs review"]],
};

export function CatalogPage({ kind, archived = false }: { kind: IntakeKind; archived?: boolean }) {
  const jobs = kind === "jd";
  const summary = usePhase2Summary();
  const controls = useListControls();
  const q = controls.params.get("q") ?? "";
  const selectedStatus = controls.params.get("status") ?? "";
  const status = archived ? "archived" : jobs && !["published", "closed"].includes(selectedStatus) ? "" : selectedStatus;
  const category = controls.params.get("category") ?? "";
  const order = controls.params.get("order") ?? "date:desc";
  const needsDetails = !jobs && !archived && controls.params.get("needs_details") === "true";
  const city = jobs ? "" : controls.params.get("city") ?? "";
  const state = jobs ? "" : controls.params.get("state") ?? "";
  const source = !jobs && !archived ? controls.params.get("source") ?? "" : "";
  const query = controls.query("date:desc");
  if (q) query.set("q", q);
  if (status) query.set("status", status);
  if (jobs && category) query.set("category", category);
  if (needsDetails) query.set("needs_details", "true");
  if (city) query.set("city", city);
  if (state) query.set("state", state);
  if (source) query.set("source", source);
  const filtered = q || (!archived && status) || category || needsDetails || city || state || source;
  const clear = () => controls.change({ q: "", status: "", category: "", needs_details: "", city: "", state: "", source: "" });
  const data = useResource<Catalog>("/phase2/" + (jobs ? "jds?" : "cvs?") + query, {
    poll: (catalog) => jobs && !archived ? 15000 : Boolean(catalog?.items.some((item) =>
      item.deletion_status === "queued" || item.deletion_status === "leased" ||
      (!jobs && activeFiles.has(item.status)))),
  });
  const statusCounts = data.data?.statuses;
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
      /> : <PageIntro title={jobs ? "Job openings" : "Candidates"}
        description={jobs ? "Every role, its job description, and how far applicants have progressed." : "Find candidates, open their CVs, and see which openings they match."}
        actions={<div className="flex flex-wrap gap-2">
          <Link href={workspacePath + "?kind=" + kind} className={buttonVariants({ variant: jobs ? "outline" : "default" })}>
            {jobs ? "Upload JDs" : "Upload CVs"}
          </Link>
          {jobs && <Link href="/dashboard/openings/new" className={buttonVariants()}><Plus size={16} /> Create opening</Link>}
        </div>} />}
      {jobs && <div className="flex flex-wrap gap-2" role="group" aria-label="Job categories">
        {[["", "All categories"] as const, ...families].map(([key, label]) =>
          <Button key={key} size="sm" variant={category === key ? "default" : "outline"}
            aria-pressed={category === key} onClick={() => controls.change({ category: key })}>
            {label}{counts.has(key) && <span className="opacity-80">{counts.get(key)}</span>}
          </Button>)}
      </div>}
      <div className={jobs && !archived ? "space-y-4" : "overflow-hidden rounded-xl border bg-card"}>
        <div className={cn("flex flex-wrap items-center gap-3", (!jobs || archived) && "p-4")}>
          {jobs && !archived && <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-muted p-1" role="group" aria-label="Opening status">
            {([['', 'All'], ['published', 'Open'], ['closed', 'Closed']] as const).map(([value, label]) =>
              <button key={value} type="button" aria-pressed={status === value}
                className={cn("h-9 rounded-[9px] px-3 text-sm font-medium transition-colors", status === value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
                onClick={() => controls.change({ status: value })}>{label}{statusCounts && <span className="ml-1.5 text-xs tabular-nums opacity-80">{value ? statusCounts[value] ?? 0 : Object.values(statusCounts).reduce((n, total) => n + total, 0)}</span>}</button>)}
          </div>}
          <SearchBox value={q} label={jobs ? "Search titles, roles, or skills" : "Search names, roles, or skills"}
            onChange={(value) => controls.change({ q: value })} />
          {!jobs && !archived && <SelectFilter label="Status" value={status} onChange={(value) => controls.change({ status: value })}>
            <option value="">All statuses</option>
            {statusOptions.cv.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </SelectFilter>}
          {!jobs && !archived && <Button variant={needsDetails ? "secondary" : "outline"} size="sm" aria-pressed={needsDetails}
            onClick={() => controls.change({ needs_details: needsDetails ? "" : "true" })}>Missing details</Button>}
          <SelectFilter label="Sort by" value={order} onChange={(value) => controls.change({ order: value })}>
            <option value="date:desc">Newest added</option><option value="date:asc">Oldest added</option>
            <option value="name:asc">Name A–Z</option><option value="name:desc">Name Z–A</option>
            {jobs && <option value="updated:desc">Recently updated</option>}
          </SelectFilter>
        </div>
        {!jobs && <div className="flex flex-wrap items-center gap-3 border-t px-4 py-3">
          {!archived && <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-muted p-1" role="group" aria-label="Candidate intake source">
            {([["", "All sources", null], ["upload", "Bulk upload", Files], ["email", "Email", Mail]] as const).map(([value, label, Icon]) =>
              <Button key={value} size="sm" variant={source === value ? "default" : "ghost"} aria-pressed={source === value}
                onClick={() => controls.change({ source: value })}>
                {Icon && <Icon size={15} aria-hidden="true" />}{label}
              </Button>)}
          </div>}
          <SearchBox value={city} label="City" onChange={(value) => controls.change({ city: value })} />
          <SearchBox value={state} label="State" onChange={(value) => controls.change({ state: value })} />
          {filtered && <Button variant="ghost" size="sm" onClick={clear}>Clear filters</Button>}
        </div>}
        {data.error && <div className="p-4"><ErrorNotice error={data.error} retrying={data.isFetching} retry={() => void data.refetch()} /></div>}
        {data.isPending && <ResultRowsSkeleton columns={5} label={jobs ? "Loading job descriptions" : "Loading candidate CVs"} />}
        {data.data && (data.data.items.length ? jobs && !archived ? (
          <ul className="grid gap-3 xl:grid-cols-2">
            {data.data.items.map((item) => {
              const path = item.revision_id ? "/dashboard/openings/" + item.id
                : workspacePath + "/files/" + item.id;
              return <li key={item.id} className="group relative flex flex-col gap-4 rounded-2xl border bg-card p-5 transition-colors hover:border-foreground/25">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={withReturn(path, controls.here)} className="line-clamp-2 text-base font-semibold after:absolute after:inset-0 after:rounded-2xl">
                        {item.name}
                      </Link>
                      <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><BriefcaseBusiness size={14} /> {families.find(([key]) => key === item.category)?.[1] ?? "Other"}{item.minimum_months != null && <><span aria-hidden="true">·</span><span>{formatExperience(item.minimum_months)} minimum</span></>}</p>
                    </div>
                  <DocumentStatus status={item.has_draft ? "update_pending" : item.status === "published" ? "open" : item.status === "draft" ? "pending_publication" : item.status} />
                </div>
                {item.skills && item.skills.length > 0 && <div className="flex flex-wrap gap-1.5">
                  {item.skills.slice(0, 3).map((skill, index) => <span key={skill + index} className="rounded-md border bg-muted/30 px-2 py-1 text-xs text-muted-foreground">{skill}</span>)}
                  {item.skills.length > 3 && <span className="px-1 py-1 text-xs text-muted-foreground">+{item.skills.length - 3} more</span>}
                </div>}
                <OpeningMetrics counts={item.pipeline_counts} />
                {Boolean(item.missing_details?.length) && <Link className="relative z-10 text-xs font-medium text-amber-700 hover:underline dark:text-amber-300"
                  href={withReturn(path, controls.here)}>Missing {item.missing_details?.join(", ")}</Link>}
                <div className="relative z-10 mt-auto flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                  <time className="text-xs text-muted-foreground" dateTime={item.date_added}>{displayTime(item.date_added)}</time>
                  <div className="flex items-center gap-2">
                    {item.revision_id && <Link className={buttonVariants({ variant: "outline", size: "sm" })}
                      href={withReturn("/dashboard/openings/" + item.id + "?tab=candidates", controls.here)}>View candidates</Link>}
                    <DocumentActions id={item.id} kind="jd" name={item.name} revision={item.revision_id} />
                  </div>
                </div>
              </li>;
            })}
          </ul>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-y bg-muted/40 text-xs text-muted-foreground">
                <tr><th scope="col" className="px-4 py-3">{jobs ? "Job title" : "Candidate"}</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  {!jobs && <th scope="col" className="px-4 py-3">Location</th>}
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
                      {!jobs && <span className="mt-1 inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs text-muted-foreground">
                        {item.source === "email" ? <><Mail size={12} /> Email</> : <><Files size={12} /> Bulk upload</>}
                      </span>}
                    </td>
                    <td className="px-4 py-3">
                      <DocumentStatus status={item.has_draft ? "draft_update" : item.status} />
                      {!archived && Boolean(item.missing_details?.length) && <Link className="mt-1 block text-xs font-medium text-amber-700 hover:underline dark:text-amber-300" href={withReturn(path, controls.here)}>
                        Missing {item.missing_details?.join(", ")}
                      </Link>}
                      {archived && item.deletion_status === "failed" && <p className="mt-1 text-xs text-destructive">Deletion failed. Try again.</p>}
                      {archived && (item.deletion_status === "queued" || item.deletion_status === "leased") &&
                        <p role="status" className="mt-1 text-xs text-muted-foreground">Deleting…</p>}
                      {!archived && run && matchStatus && <Link className="mt-1 block text-xs text-muted-foreground hover:underline"
                        href={matchRunLink(run)}>{matchStatus}</Link>}
                    </td>
                    {!jobs && <td className="px-4 py-3 text-muted-foreground">{[item.city, item.state].filter(Boolean).join(", ") || "Not provided"}</td>}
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
          description={filtered ? "Try a different search or clear the filters."
            : archived ? "Documents you archive will appear here." : "Uploaded documents will appear here."}
          action={filtered &&
            <Button variant="outline" onClick={clear}>Clear filters</Button>} />)}
        {data.data && <Pagination total={data.data.total} page={controls.page} size={controls.size}
          onPage={(page) => controls.change({ page: String(page) })} />}
      </div>
    </section>
  );
}
