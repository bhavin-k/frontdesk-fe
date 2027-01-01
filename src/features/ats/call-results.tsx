"use client";

import Link from "next/link";
import { useRef, useState, type PointerEvent } from "react";
import { PhoneCall } from "lucide-react";
import { Sankey, type SankeyLinkProps, type SankeyNodeProps } from "recharts";
import { ChartContainer } from "@/components/ui/chart";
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

const rowHeight = 38;
const minimumHeight = 260;
const thinnestFlow = 2;
const labelGap = 10;
const labelWidth = 250;
const chartMargin = { top: 12, right: labelWidth, bottom: 12, left: 4 };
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
  });
  return [...middle, ...ends].filter(flow => flow.value > 0);
}

function FlowChart({ flows, total, unit }: { flows: Flow[]; total: number; unit: (count: number) => string }) {
  const frame = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<{ key: string; x: number; y: number } | null>(null);
  const shown = flows.find(flow => flow.key === active?.key);
  const ends = flows.filter(flow => flow.stage);
  const place = (key?: string) => flows.findIndex(flow => flow.key === key);
  const links = ends.map(flow => ({ source: place(flow.stage), target: place(flow.key), value: flow.value }));
  const height = Math.max(minimumHeight, ends.length * rowHeight);
  // A result is lit together with the step it came from, and a step with all its results.
  const lit = (flow: Flow) => !shown || [flow.key, flow.stage].includes(shown.key) || shown.stage === flow.key;

  function follow(key: string, event: PointerEvent) {
    const box = frame.current?.getBoundingClientRect();
    if (box) setActive({ key, x: Math.min(event.clientX - box.left + tipOffset, box.width - tipWidth), y: event.clientY - box.top + tipOffset });
  }
  const pointer = (key: string) => ({ onPointerMove: (event: PointerEvent) => follow(key, event), onPointerLeave: () => setActive(null) });

  function renderLink({ sourceX, sourceY, sourceControlX, targetX, targetY, targetControlX, linkWidth, index }: SankeyLinkProps) {
    const flow = ends[index];
    const ribbon = <path d={`M${sourceX},${sourceY}C${sourceControlX},${sourceY} ${targetControlX},${targetY} ${targetX},${targetY}`}
      fill="none" stroke="currentColor" strokeWidth={Math.max(thinnestFlow, linkWidth)} data-flow={flow.key} data-lit={lit(flow)}
      className={cn("transition-[stroke-opacity] motion-reduce:transition-none", tone(flow.key),
        !shown ? "[stroke-opacity:0.16]" : lit(flow) ? "[stroke-opacity:0.38]" : "[stroke-opacity:0.05]")} {...pointer(flow.key)} />;
    // The label beside the flow is the link for keyboards and screen readers.
    return <Link key={flow.key} href={flow.href ?? ""} tabIndex={-1} aria-hidden="true">{ribbon}</Link>;
  }

  function renderNode({ x, y, width, height: size, index }: SankeyNodeProps) {
    const flow = flows[index];
    const middle = y + size / 2;
    const hitHeight = Math.max(size, rowHeight * 0.6);
    const content = <>
      {flow.href && <rect x={x} y={middle - hitHeight / 2} width={labelWidth} height={hitHeight} fill="transparent" />}
      <rect x={x} y={y} width={width} height={Math.max(thinnestFlow, size)} rx={2} fill="currentColor" className={tone(flow.key)} />
      <text x={x + width + labelGap} y={middle} dominantBaseline="central" className="fill-foreground text-[13px] font-medium">
        {flow.name}<tspan dx={8} className={cn("font-normal tabular-nums", flow.href && "fill-muted-foreground")}>{flow.value} · {share(flow.value, total)}</tspan>
      </text>
    </>;
    const style = cn("outline-none transition-opacity motion-reduce:transition-none", !lit(flow) && "opacity-30");
    if (!flow.href) return <g key={flow.key} className={style} {...pointer(flow.key)}>{content}</g>;
    return <Link key={flow.key} href={flow.href} aria-label={`${flow.path}: ${unit(flow.value)}, ${share(flow.value, total)}. Show candidates`}
      className={cn(style, "focus-visible:underline")} {...pointer(flow.key)}
      onFocus={() => setActive({ key: flow.key, x: Math.max(0, x - tipWidth - tipOffset), y: middle })} onBlur={() => setActive(null)}>{content}</Link>;
  }

  return <div ref={frame} className="relative">
    <ChartContainer config={{}} className="aspect-auto w-full" style={{ height }} initialDimension={{ width: 900, height }}>
      <Sankey data={{ nodes: flows.map(({ name }) => ({ name })), links }} sort={false} nodeWidth={8} nodePadding={18} linkCurvature={0.5}
        margin={chartMargin} node={renderNode} link={renderLink} accessibilityLayer={false} />
    </ChartContainer>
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
  const unit = (count: number) => `${count} ${everyCall ? "call" : "candidate"}${count === 1 ? "" : "s"}`;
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
        {/* Keeps its width while hidden, which the chart needs to measure itself. */}
        <div className="invisible h-0 overflow-hidden @2xl:visible @2xl:h-auto @2xl:overflow-visible"><FlowChart flows={flows} total={data.total} unit={unit} /></div>
        <div className="@2xl:hidden"><FlowList flows={flows} total={data.total} /></div>
      </> : <EmptyState icon={<PhoneCall />} title="No finished calls in this period" description="Results appear here after screening calls end. Try a longer period or another job." />}
    </div>}
  </section>;
}
