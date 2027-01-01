"use client";

import Link from "next/link";
import { useRef, useState, type PointerEvent } from "react";
import { PhoneCall } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { SelectFilter, useListControls } from "@/features/bulk-intake/list-controls";
import { EmptyState, ErrorNotice, useResource } from "@/features/dashboard/ui";
import { cn } from "@/lib/utils";

const stages = { answered: "Answered", unanswered: "Not answered" } as const;
type Stage = keyof typeof stages;
export const callResults = {
  completed: ["Screening completed", "answered"],
  another_time: ["Asked for another time", "answered"],
  declined: ["Candidate declined", "answered"],
  asked_hr: ["Asked for HR", "answered"],
  wrong_person: ["Wrong person", "answered"],
  candidate_side: ["Ended on candidate's side", "answered"],
  cut_off: ["Call cut off", "answered"],
  silent: ["Candidate went silent", "answered"],
  time_up: ["Time ran out", "answered"],
  ended_early: ["Ended early by Frontdesk", "answered"],
  no_answer: ["No answer or busy", "unanswered"],
  voicemail: ["Voicemail", "unanswered"],
  failed: ["Call failed", "unanswered"],
} as const satisfies Record<string, readonly [string, Stage]>;
export type CallResult = keyof typeof callResults;

export const callPeriods = { "7": "Last 7 days", "30": "Last 30 days", "90": "Last 90 days" } as const;
const defaultPeriod = "30";

type CallInsights = {
  total: number; answered: number; average_seconds: number | null;
  results: Partial<Record<CallResult, number>>; openings: { id: string; title: string }[];
};
type Flow = { key: string; name: string; path: string; stage?: Stage; value: number; href?: string };

// Chart heights in pixels. Small results keep room for their label while their flow stays true to size.
const totalHeight = 280;
const smallestResult = 46;
const resultGap = 8;
const thinnestFlow = 2;
const cardOverhang = 8;
// Keeps the hover box clear of the pointer and inside the chart.
const tipOffset = 14;
const tipWidth = 270;

const tones: Record<string, string> = { completed: "text-success", failed: "text-destructive" };
const tone = (key: string) => tones[key] ?? "text-foreground";

function share(value: number, total: number) {
  const percent = total ? value / total * 100 : 0;
  return percent > 0 && percent < 1 ? "<1%" : `${Math.round(percent)}%`;
}

function callLength(seconds: number | null) {
  if (seconds === null) return "—";
  return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, "0")}s`;
}

function flowsOf(data: CallInsights, linkTo: (result: CallResult) => string): Flow[] {
  const counts = { answered: data.answered, unanswered: data.total - data.answered };
  const middle = (Object.keys(stages) as Stage[]).map(stage => ({
    key: stage, name: stages[stage], path: stages[stage], value: counts[stage],
  }));
  const ends = (Object.keys(callResults) as CallResult[]).map(result => {
    const [name, stage] = callResults[result];
    return { key: result, name, stage, path: `${stages[stage]} → ${name}`, value: data.results[result] ?? 0, href: linkTo(result) };
  }).sort((a, b) => Number(a.stage === "unanswered") - Number(b.stage === "unanswered") || b.value - a.value);
  return [...middle, ...ends].filter(flow => flow.value > 0);
}

function FlowChart({ flows, total, start, unit }: { flows: Flow[]; total: number; start: string; unit: (count: number) => string }) {
  const frame = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<{ key: string; x: number; y: number } | null>(null);
  const shown = flows.find(flow => flow.key === active?.key);
  const lit = (flow: Flow) => !shown || flow.key === shown.key || flow.stage === shown.key;
  const sizes = flows.filter(flow => flow.stage).map(flow => {
    const size = Math.max(thinnestFlow, flow.value / total * totalHeight);
    return { flow, size, room: Math.max(smallestResult, size) };
  });
  const sum = (values: number[]) => values.reduce((all, value) => all + value, 0);
  const height = sum(sizes.map(({ room }) => room + resultGap)) - resultGap;
  const top = (height - totalHeight) / 2;
  const ends = sizes.map((end, index) => {
    const before = sizes.slice(0, index);
    return { ...end, from: top + sum(before.map(({ size }) => size)), y: sum(before.map(({ room }) => room + resultGap)) };
  });

  function follow(key: string, event: PointerEvent) {
    const box = frame.current?.getBoundingClientRect();
    if (box) setActive({ key, x: Math.min(event.clientX - box.left + tipOffset, box.width - tipWidth), y: event.clientY - box.top + tipOffset });
  }
  const pointer = (key: string) => ({ onPointerMove: (event: PointerEvent) => follow(key, event), onPointerLeave: () => setActive(null) });

  return <div ref={frame} className="relative" style={{ height }}>
    <div className="absolute left-0 w-[36%] border-l-10 border-foreground/50 bg-foreground/15" style={{ top, height: totalHeight }}>
      <p className="absolute top-1/2 left-3 -translate-y-1/2 text-sm font-semibold">{start}<span className="block font-normal text-foreground/80 tabular-nums">{unit(total)}</span></p>
    </div>
    {/* Only the flows stretch with the page; labels are ordinary text on top of them. */}
    <svg aria-hidden="true" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="absolute right-2.5 h-full w-[calc(42%-0.625rem)]">
      {ends.map(({ flow, size, room, from, y }) => {
        const to = y + (room - size) / 2;
        return <Link key={flow.key} href={flow.href ?? ""} tabIndex={-1}>
          <path d={`M0,${from}C50,${from} 50,${to} 100,${to}V${to + size}C50,${to + size} 50,${from + size} 0,${from + size}Z`} fill="currentColor"
            data-flow={flow.key} data-lit={lit(flow)} {...pointer(flow.key)}
            className={cn("transition-[fill-opacity] motion-reduce:transition-none", tone(flow.key), !shown ? "[fill-opacity:0.16]" : lit(flow) ? "[fill-opacity:0.32]" : "[fill-opacity:0.05]")} />
        </Link>;
      })}
    </svg>
    <div className="absolute left-[36%] flex w-[22%] flex-col gap-4 rounded-xl border border-foreground/40 bg-card p-4" style={{ top: top - cardOverhang, height: totalHeight + 2 * cardOverhang }}>
      {flows.filter(flow => !flow.stage).map(flow => <p key={flow.key} className="text-sm font-semibold" {...pointer(flow.key)}>{flow.name}
        <span className="block font-normal text-muted-foreground tabular-nums">{unit(flow.value)} · {share(flow.value, total)}</span></p>)}
    </div>
    {ends.map(({ flow, room, y }) => <Link key={flow.key} href={flow.href ?? ""} style={{ top: y, height: room }} {...pointer(flow.key)}
      aria-label={`${flow.path}: ${unit(flow.value)}, ${share(flow.value, total)}. Show candidates`}
      onFocus={() => setActive({ key: flow.key, x: 0, y })} onBlur={() => setActive(null)}
      className={cn("absolute right-0 flex items-center gap-3 text-right text-sm font-semibold outline-none transition-opacity focus-visible:underline motion-reduce:transition-none", !lit(flow) && "opacity-35")}>
      <span>{flow.name}<span className="block font-normal text-foreground/80 tabular-nums">{unit(flow.value)} · {share(flow.value, total)}</span></span>
      <span className={cn("h-full w-2.5", flow.key in tones ? "bg-current" : "bg-foreground/50", tone(flow.key))} />
    </Link>)}
    {shown && active && <div role="tooltip" style={{ left: active.x, top: active.y, maxWidth: tipWidth }}
      className="pointer-events-none absolute z-10 rounded-lg border bg-popover px-3 py-2 text-popover-foreground shadow-md">
      <p className="text-sm font-semibold tabular-nums">{unit(shown.value)} · {share(shown.value, total)}</p>
      <p className="text-xs text-muted-foreground">{shown.path}</p>
    </div>}
  </div>;
}

function FlowList({ flows, total }: { flows: Flow[]; total: number }) {
  return <div className="space-y-5">{flows.filter(flow => flow.key in stages).map(stage => <section key={stage.key} aria-label={stage.name}>
    <h3 className="flex justify-between border-b pb-2 text-sm font-semibold">{stage.name}<span className="tabular-nums">{stage.value} · {share(stage.value, total)}</span></h3>
    {flows.filter(flow => flow.stage === stage.key).map(flow => <Link key={flow.key} href={flow.href ?? ""} className="block rounded-lg px-1 py-2.5 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring">
      <span className="mb-2 flex justify-between gap-3 text-sm"><span>{flow.name}</span><span className="shrink-0 text-muted-foreground tabular-nums">{flow.value} · {share(flow.value, total)}</span></span>
      <span className="block h-2 overflow-hidden rounded-full bg-muted"><span className={cn("block h-full rounded-full bg-current", tone(flow.key))} style={{ width: `${flow.value / total * 100}%` }} /></span>
    </Link>)}
  </section>)}</div>;
}

export function CallResults() {
  const { params, change } = useListControls();
  const period = params.get("days") ?? defaultPeriod;
  const opening = params.get("opening") ?? "";
  const everyCall = params.get("every_call") === "true";
  const query = new URLSearchParams();
  if (period in callPeriods) query.set("days", period);
  if (opening) query.set("opening", opening);
  if (everyCall) query.set("every_call", "true");
  const resource = useResource<CallInsights>("/ats/insights/calls?" + query, { poll: 15000, keepPrevious: true });
  const data = resource.data;
  const unit = (count: number) => `${count.toLocaleString("en-IN")} ${everyCall ? "call" : "candidate"}${count === 1 ? "" : "s"}`;
  const flows = data ? flowsOf(data, result => `/dashboard/screening?${new URLSearchParams([["result", result], ...query])}`) : [];
  const completed = data?.results.completed ?? 0;
  const numbers = data ? [
    ["Answer rate", data.total ? share(data.answered, data.total) : "—", `${data.answered} of ${unit(data.total)} answered`],
    ["Completion rate", data.answered ? share(completed, data.answered) : "—", `${completed} of ${data.answered} answered finished the screening`],
    ["Average call length", callLength(data.average_seconds), "Answered calls only"],
  ] : [];
  return <section aria-labelledby="call-results-title" className="@container min-w-0 rounded-2xl border bg-card p-5">
    <h2 id="call-results-title" className="font-semibold">How screening calls ended</h2>
    <p className="mt-1 text-sm text-muted-foreground">{everyCall ? "Every call is counted, including repeat calls." : "Each candidate is counted once per job, by their latest call."} Select a result to see the candidates.</p>
    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
      <SelectFilter label="Period" value={period in callPeriods ? period : "all"} onChange={days => change({ days })}>
        {Object.entries(callPeriods).map(([days, label]) => <option key={days} value={days}>{label}</option>)}
        <option value="all">All time</option>
      </SelectFilter>
      <SelectFilter label="Job" value={opening} onChange={value => change({ opening: value })}>
        <option value="">All jobs</option>
        {opening && !data?.openings.some(job => job.id === opening) && <option value={opening}>Selected job</option>}
        {data?.openings.map(job => <option key={job.id} value={job.id}>{job.title}</option>)}
      </SelectFilter>
      <label htmlFor="count-all-calls" className="flex items-center gap-2 text-sm font-medium"><Switch id="count-all-calls" checked={everyCall} onCheckedChange={on => change({ every_call: on ? "true" : "" })} /> Count all calls</label>
    </div>
    {resource.error && <div className="mt-4"><ErrorNotice error={resource.error} retry={() => void resource.refetch()} /></div>}
    {resource.isPending && <Skeleton className="mt-5 h-80 rounded-xl" />}
    {data && <div className={cn("transition-opacity", resource.isPlaceholderData && "opacity-60")}>
      <dl className="my-5 grid gap-3 @lg:grid-cols-3">{numbers.map(([label, value, hint]) => <div key={label} className="rounded-xl border p-4">
        <dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd><dd className="mt-1 text-xs text-muted-foreground">{hint}</dd>
      </div>)}</dl>
      {flows.length ? <>
        <div className="hidden @2xl:block"><FlowChart flows={flows} total={data.total} start={everyCall ? "Calls" : "Candidates called"} unit={unit} /></div>
        <div className="@2xl:hidden"><FlowList flows={flows} total={data.total} /></div>
      </> : <EmptyState icon={<PhoneCall />} title="No finished calls in this period" description="Results appear here after screening calls end. Try a longer period or another job." />}
    </div>}
  </section>;
}
