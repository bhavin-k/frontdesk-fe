"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowUpRight, BriefcaseBusiness, Headphones } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TableCardSkeleton } from "@/components/loading-skeletons";
import { EmptyState, ErrorNotice, PageIntro, useResource } from "@/features/dashboard/ui";
import { Pagination, SearchBox, SelectFilter, useListControls, withReturn } from "@/features/bulk-intake/list-controls";
import type { Paged } from "@/features/bulk-intake/types";
import { callPeriods, callResults } from "@/features/ats/call-results";
import { displayTime } from "@/features/recruitment/api";
import { cn } from "@/lib/utils";

type Opening = { id: string; title: string; total: number; completed: number; attention: number };
type Screening = {
  id: string; name: string; title: string; review_status: "completed" | "attention" | "in_progress";
  overall_score: string | number | null; attempt_count: number; duration_seconds: string | number; date: string;
};
type Catalog = Paged<Screening> & { openings: Opening[] };

const statuses = {
  completed: ["Completed", "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"],
  attention: ["Needs attention", "bg-amber-500/10 text-amber-700 dark:text-amber-300"],
  in_progress: ["In progress", "bg-blue-500/10 text-blue-700 dark:text-blue-300"],
} as const;

// Leaves room for the sticky page header when the results are scrolled into view.
const VISIBLE_TOP_MARGIN_PX = 120;

function revealResults(results: HTMLElement) {
  const { top } = results.getBoundingClientRect();
  if (top >= 0 && top <= window.innerHeight - VISIBLE_TOP_MARGIN_PX) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  results.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
}

export function ScreeningCatalog() {
  const controls = useListControls();
  const opening = controls.params.get("opening") ?? "";
  const status = controls.params.get("status") ?? "";
  const search = controls.params.get("q") ?? "";
  const query = controls.query("date:desc");
  if (opening) query.set("opening", opening);
  if (status) query.set("status", status);
  if (search) query.set("q", search);
  const result = controls.params.get("result") ?? "";
  const days = controls.params.get("days") ?? "";
  const everyCall = controls.params.get("every_call") === "true";
  if (result) query.set("result", result);
  if (result && days) query.set("days", days);
  if (result && everyCall) query.set("every_call", "true");
  const period = callPeriods[days as keyof typeof callPeriods];
  const resource = useResource<Catalog>("/ats/screenings?" + query, { poll: 15000 });
  const data = resource.data;
  const openings = data?.openings ?? [];
  const total = openings.reduce((sum, row) => sum + row.total, 0);
  const completed = openings.reduce((sum, row) => sum + row.completed, 0);
  const attention = openings.reduce((sum, row) => sum + row.attention, 0);
  const results = useRef<HTMLElement>(null);
  // Picking an opening reloads the list, so the scroll waits until the new results render.
  const revealPending = useRef(false);
  useEffect(() => {
    if (!revealPending.current || !data || !results.current) return;
    revealPending.current = false;
    revealResults(results.current);
  }, [data]);
  function chooseOpening(id: string) {
    revealPending.current = true;
    controls.change({ opening: id });
  }

  return <section className="space-y-5">
    <PageIntro title="Screening" description="Review screening calls by job opening, listen to recordings and inspect candidate scores." />
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      {([["All screenings", total], ["Completed", completed], ["Needs attention", attention]] as const).map(([label, value]) =>
        <div key={label} className="rounded-xl border bg-card p-3 sm:p-4">
          <p className="text-xs text-muted-foreground sm:text-sm">{label}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{data ? value : "—"}</p>
        </div>)}
    </div>
    {resource.error && <ErrorNotice error={resource.error} retry={() => void resource.refetch()} />}
    {resource.isPending && <TableCardSkeleton />}
    {data && <div className="grid items-start gap-4 xl:grid-cols-[minmax(14rem,1fr)_minmax(0,3fr)]">
      <section className="rounded-xl border bg-card p-3" aria-label="Job openings">
        <h2 className="px-2 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Job openings</h2>
        <div className="flex max-h-96 flex-col gap-1 overflow-y-auto">
          <button type="button" aria-pressed={!opening} onClick={() => chooseOpening("")}
            className={cn("flex items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium", !opening ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
            All openings <span className="tabular-nums">{total}</span>
          </button>
          {openings.map(job => <button key={job.id} type="button" aria-pressed={opening === job.id}
            onClick={() => chooseOpening(job.id)}
            className={cn("flex items-start gap-2 rounded-lg px-3 py-2.5 text-left text-sm", opening === job.id ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
            <BriefcaseBusiness size={16} className="mt-0.5 shrink-0" />
            <span className="min-w-0 flex-1"><span className="block font-medium">{job.title}</span>
              <span className="text-xs opacity-75">{job.completed} completed</span></span>
            <span className="tabular-nums">{job.total}</span>
          </button>)}
        </div>
      </section>
      <section ref={results} aria-label="Screening calls" className="min-w-0 scroll-mt-28 overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-center gap-3 p-4">
          <SearchBox value={search} label="Find candidate or opening" onChange={value => controls.change({ q: value })} />
          <SelectFilter label="Status" value={status} onChange={value => controls.change({ status: value })}>
            <option value="">All statuses</option>
            {Object.entries(statuses).map(([key, value]) => <option key={key} value={key}>{value[0]}</option>)}
          </SelectFilter>
          <SelectFilter label="Call result" value={result} onChange={value => controls.change({ result: value, days: "", every_call: "" })}>
            <option value="">All results</option>
            {Object.entries(callResults).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
          </SelectFilter>
          <SelectFilter label="Sort by" value={controls.params.get("order") ?? "date:desc"} onChange={value => controls.change({ order: value })}>
            <option value="date:desc">Recent calls</option><option value="score:desc">Highest score</option>
            <option value="name:asc">Name A–Z</option>
          </SelectFilter>
        </div>
        {result && (period || everyCall) && <div className="flex flex-wrap items-center gap-2 px-4 pb-3 text-sm text-muted-foreground">
          {everyCall ? "Candidates with any call that ended this way" : "Candidates whose latest call ended this way"}{period && ` · ${period}`}
          <Button size="sm" variant="ghost" onClick={() => controls.change({ result: "", days: "", every_call: "" })}>Clear</Button>
        </div>}
        {data.items.length ? <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-y bg-muted/40 text-xs text-muted-foreground"><tr>
              {["Candidate / opening", "Status", "Score", "Attempts", "Last call", ""].map(label =>
                <th key={label} scope="col" className="px-4 py-3 whitespace-nowrap">{label || <span className="sr-only">Open result</span>}</th>)}
            </tr></thead>
            <tbody className="divide-y">{data.items.map(row => <tr key={row.id} className="hover:bg-muted/30">
              <td className="min-w-40 px-4 py-3"><Link className="font-medium hover:underline" href={withReturn("/dashboard/screening/" + row.id, controls.here)}>{row.name}</Link>
                <p className="mt-0.5 text-xs text-muted-foreground">{row.title}</p></td>
              <td className="px-4 py-3"><span className={cn("inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium", statuses[row.review_status][1])}>{statuses[row.review_status][0]}</span></td>
              <td className="px-4 py-3 font-semibold tabular-nums">{row.overall_score == null ? "—" : Number(row.overall_score).toFixed(1) + "%"}</td>
              <td className="px-4 py-3 tabular-nums">{row.attempt_count}</td>
              <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">{displayTime(row.date)}</td>
              <td className="px-4 py-3"><Button size="sm" variant="outline" render={<Link href={withReturn("/dashboard/screening/" + row.id, controls.here)} />}>Review <ArrowUpRight size={14} /></Button></td>
            </tr>)}</tbody>
          </table>
        </div> : <EmptyState icon={<Headphones />} title="No screening calls"
          description="Candidates appear here when their screening calls begin. Try another opening or filter." />}
        <Pagination total={data.total} page={controls.page} size={controls.size} onPage={page => controls.change({ page: String(page) })} />
      </section>
    </div>}
  </section>;
}
