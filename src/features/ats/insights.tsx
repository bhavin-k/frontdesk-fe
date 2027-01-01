"use client";

import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { ArrowUpRight, BriefcaseBusiness, CalendarCheck, ChartColumnIncreasing, ClipboardCheck, Files, Mail, RefreshCw, Sparkles, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useBusiness } from "@/features/dashboard/business-context";
import { ErrorNotice, PageIntro, useResource } from "@/features/dashboard/ui";
import { scoreBands, type ScoreBand } from "@/features/bulk-intake/types";
import { matchQueue, workspacePath } from "@/features/bulk-intake/workspace";
import { CallResults } from "@/features/ats/call-results";
import { api, displayTime } from "@/features/recruitment/api";
import { cn } from "@/lib/utils";

const stages = [
  ["review", "CV matches to review", "bg-amber-500"],
  ["shortlisted", "Shortlisted", "bg-emerald-500"],
  ["waiting", "Waiting for booking", "bg-sky-500"],
  ["scheduled", "Screening scheduled", "bg-violet-500"],
  ["screening_review", "Screenings to review", "bg-orange-500"],
  ["interview", "Human interview", "bg-teal-500"],
  ["closed", "Closed", "bg-muted-foreground/50"],
] as const;
const bandColors = ["bg-muted-foreground/50", "bg-sky-500", "bg-amber-500", "bg-emerald-500"];
const destinations = {
  review: "/dashboard/review", shortlisted: "/dashboard/pipeline?step=shortlisted",
  waiting: "/dashboard/pipeline?step=waiting", scheduled: "/dashboard/pipeline?step=scheduled",
  screening_review: "/dashboard/screening", interview: "/dashboard/pipeline?step=interview",
  intake: workspacePath, openings: "/dashboard/openings",
};
type Snapshot = {
  total_cvs: number; total_jds: number; cvs_above_threshold: number; open_openings: number;
  stage_counts: Record<string, number>; score_bands: Partial<Record<ScoreBand, number>>;
  openings: { id: string; title: string; total: number; review: number }[];
  sources: { email: number; upload: number }; trend: { date: string; total: number }[]; as_of: string;
};
type Briefing = { summary: string; actions: { destination: keyof typeof destinations; text: string }[]; as_of: string };
const panel = "min-w-0 rounded-2xl border bg-card p-5";
const dayFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const dateLabel = (date: string) => dayFormat.format(new Date(date + "T00:00:00Z"));

function BarRow({ label, total, max, href, color }: { label: string; total: number; max: number; href: string; color: string }) {
  return <Link href={href} className="group block rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring">
    <div className="mb-2 flex items-center justify-between gap-3 text-sm"><span className="truncate font-medium">{label}</span><span className="flex shrink-0 items-center gap-2 font-semibold tabular-nums">{total}<ArrowUpRight size={13} className="text-muted-foreground" /></span></div>
    <div className="h-2 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full transition-[width]", color)} style={{ width: `${total / Math.max(max, 1) * 100}%` }} /></div>
  </Link>;
}

export function HiringInsights() {
  const { business } = useBusiness();
  return <Insights key={business?.tenant_id ?? "no-business"} />;
}

function Insights() {
  const { base } = useBusiness();
  const data = useResource<Snapshot>("/ats/insights", { poll: 15000 });
  const ai = useMutation({ mutationFn: () => api<Briefing>(base + "/ats/insights/briefing", { method: "POST", body: "{}" }) });
  const stats = data.data;
  const count = (key: string) => stats?.stage_counts[key] ?? 0;
  const toReview = count("review") + count("screening_review");
  const kpis = stats ? [
    { label: "Open jobs", value: stats.open_openings, hint: `${stats.total_jds} job descriptions`, icon: BriefcaseBusiness, href: "/dashboard/openings?status=published", tone: "text-sky-600 dark:text-sky-300" },
    { label: "CVs received", value: stats.total_cvs, hint: "From uploads and email", icon: UsersRound, href: "/dashboard/candidates", tone: "text-violet-600 dark:text-violet-300" },
    { label: "Strong matches", value: stats.cvs_above_threshold, hint: "CVs with a best score above 75%", icon: ChartColumnIncreasing, href: "/dashboard/review?mode=history&score_band=75-100", tone: "text-emerald-600 dark:text-emerald-300" },
    { label: "Needs your attention", value: toReview, hint: `${count("review")} CV matches · ${count("screening_review")} screenings`, icon: ClipboardCheck, href: count("review") ? "/dashboard/review" : "/dashboard/screening", tone: "text-amber-600 dark:text-amber-300" },
  ] : [];
  const stageMax = Math.max(1, ...Object.values(stats?.stage_counts ?? {}));
  const bandMax = Math.max(1, ...Object.values(stats?.score_bands ?? {}));
  const trendMax = Math.max(1, ...(stats?.trend ?? []).map(day => day.total));
  const sourceTotal = (stats?.sources.email ?? 0) + (stats?.sources.upload ?? 0);
  return <section className="space-y-5">
    <PageIntro title="Hiring insights" description="Understand hiring activity, candidate sources and the next decisions for your team."
      actions={<Button variant="outline" loading={data.isFetching} onClick={() => void data.refetch()}><RefreshCw size={16} /> Refresh</Button>} />
    {stats && <div className="flex items-center gap-2 text-xs text-muted-foreground"><span className="size-2 rounded-full bg-emerald-500" /> Live data · Updated {displayTime(stats.as_of)}</div>}
    {data.error && <ErrorNotice error={data.error} retry={() => void data.refetch()} />}
    {data.isPending && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}</div>}
    {stats && <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{kpis.map(({ label, value, hint, icon: Icon, href, tone }) => <Link key={label} href={href} className="group rounded-2xl border bg-card p-4 transition-colors hover:border-foreground/30">
        <div className="flex items-center justify-between gap-2"><span className={cn("rounded-lg bg-muted p-2", tone)}><Icon size={19} /></span><ArrowUpRight size={16} className="text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></div>
        <p className="mt-3 text-sm font-medium text-muted-foreground">{label}</p><p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{value}</p><p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      </Link>)}</div>
      <section className="rounded-2xl border border-violet-500/25 bg-linear-to-br from-violet-500/8 via-card to-card p-5" aria-labelledby="briefing-title">
        <div className="flex flex-wrap items-start justify-between gap-3"><div className="flex items-start gap-3"><div className="rounded-xl bg-violet-500/15 p-2.5 text-violet-700 dark:text-violet-300"><Sparkles size={20} /></div><div><h2 id="briefing-title" className="font-semibold">AI hiring briefing</h2><p className="mt-1 text-sm text-muted-foreground">Get plain-language priorities based on your current hiring numbers.</p></div></div><Button loading={ai.isPending} disabled={!base} onClick={() => ai.mutate()}><Sparkles size={15} /> {ai.data ? "Update briefing" : "Generate briefing"}</Button></div>
        {ai.error && <div className="mt-4"><ErrorNotice error={ai.error} retry={() => ai.mutate()} /></div>}
        {ai.isPending && <div className="mt-4 space-y-2"><Skeleton className="h-4 w-4/5" /><Skeleton className="h-4 w-3/5" /></div>}
        {ai.data && <div className="mt-4 space-y-3"><p className="text-sm leading-relaxed">{ai.data.summary}</p><div className="grid gap-2 lg:grid-cols-3">{ai.data.actions.map(({ destination, text }) => <Link key={destination + text} href={destinations[destination]} className="flex items-start justify-between gap-3 rounded-xl border bg-card/80 p-3 text-sm hover:bg-muted"><span>{text}</span><ArrowUpRight className="mt-0.5 size-4 shrink-0 text-violet-600 dark:text-violet-300" /></Link>)}</div><p className="text-xs text-muted-foreground">Based on data at {displayTime(ai.data.as_of)}</p></div>}
      </section>
      <CallResults />
      <div className="grid gap-4 xl:grid-cols-2">
        <section className={panel}><h2 className="font-semibold">Where applications stand</h2><p className="mb-3 mt-1 text-sm text-muted-foreground">Select a stage to see the applicants in it.</p>{stages.map(([key, label, tone]) => <BarRow key={key} label={label} total={count(key)} max={stageMax} href={"/dashboard/pipeline?step=" + key} color={tone} />)}</section>
        <section className={panel}><h2 className="font-semibold">Job openings</h2><p className="mb-3 mt-1 text-sm text-muted-foreground">Open roles with the most applicants needing review first.</p>{stats.openings.length ? <div className="divide-y">{stats.openings.map(opening => <Link key={opening.id} href={"/dashboard/openings/" + opening.id + "?tab=candidates"} className="group flex items-center gap-3 rounded-lg py-3 hover:bg-muted/30"><span className="rounded-lg bg-muted p-2 text-muted-foreground"><BriefcaseBusiness size={17} /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{opening.title}</p><p className="text-xs text-muted-foreground">{opening.total} applicant{opening.total === 1 ? "" : "s"}</p></div>{opening.review > 0 ? <span className="rounded-full bg-amber-500/12 px-2 py-1 text-xs font-medium text-amber-700 dark:text-amber-300">{opening.review} to review</span> : <span className="text-xs text-muted-foreground">Up to date</span>}<ArrowUpRight size={14} className="text-muted-foreground" /></Link>)}</div> : <p className="py-8 text-center text-sm text-muted-foreground">No open roles yet.</p>}<Link href="/dashboard/openings" className="mt-4 inline-flex items-center gap-1 text-sm font-medium hover:underline">View all openings <ArrowUpRight size={14} /></Link></section>
        <section className={panel}><h2 className="font-semibold">CV intake over time</h2><p className="mt-1 text-sm text-muted-foreground">CVs added in the last 14 days (UTC)</p><div className="mt-4 flex h-36 items-end gap-1.5 border-b pb-2">{stats.trend.map(day => <div key={day.date} className="group flex h-full flex-1 flex-col justify-end" role="img" aria-label={`${dateLabel(day.date)}: ${day.total} CVs`} title={`${dateLabel(day.date)} · ${day.total} CVs`}><div className="relative rounded-t-md bg-sky-500/75 outline-none transition-colors group-hover:bg-sky-500 group-focus:bg-sky-500" style={{ height: `${day.total / trendMax * 100}%`, minHeight: day.total ? 5 : 1 }} /></div>)}</div><div className="mt-2 flex justify-between text-xs text-muted-foreground"><span>{stats.trend[0] && dateLabel(stats.trend[0].date)}</span><span>{stats.trend.at(-1) && dateLabel(stats.trend.at(-1)!.date)}</span></div></section>
        <section className={panel}><h2 className="font-semibold">How candidates found us</h2><p className="mt-1 text-sm text-muted-foreground">CVs from connected mailboxes and direct uploads</p><div className="my-5 flex h-3 gap-1 overflow-hidden rounded-full bg-muted">{sourceTotal > 0 && <><span className="rounded-full bg-sky-500" style={{ width: `${stats.sources.email / sourceTotal * 100}%` }} /><span className="rounded-full bg-violet-500" style={{ width: `${stats.sources.upload / sourceTotal * 100}%` }} /></>}</div>{([["email", "Email", Mail, "text-sky-600 dark:text-sky-300"], ["upload", "Bulk upload", Files, "text-violet-600 dark:text-violet-300"]] as const).map(([key, label, Icon, tone]) => <Link key={key} href={"/dashboard/candidates?source=" + key} className="flex items-center gap-3 rounded-xl p-3 hover:bg-muted/50"><Icon className={cn("size-5", tone)} /><span className="flex-1 text-sm font-medium">{label}</span><span className="font-semibold tabular-nums">{stats.sources[key]}</span><span className="w-12 text-right text-xs text-muted-foreground">{sourceTotal ? Math.round(stats.sources[key] / sourceTotal * 100) : 0}%</span><ArrowUpRight size={14} className="text-muted-foreground" /></Link>)}</section>
        <section className={panel}><h2 className="font-semibold">CV match quality</h2><p className="mb-3 mt-1 text-sm text-muted-foreground">Each CV's highest active match score. Open any range to review its results.</p>{scoreBands.map(([key, label], i) => <BarRow key={key} label={label} total={stats.score_bands[key] ?? 0} max={bandMax} href={matchQueue(undefined, undefined, "history") + "&score_band=" + key} color={bandColors[i]} />)}</section>
        <section className={panel}><h2 className="font-semibold">Screening and interviews</h2><p className="mb-4 mt-1 text-sm text-muted-foreground">Continue with candidates in the following stages.</p>{([["waiting", "Waiting to book", Mail], ["scheduled", "Screenings scheduled", CalendarCheck], ["screening_review", "Screenings ready for review", ClipboardCheck], ["interview", "Human interviews", UsersRound]] as const).map(([stage, label, Icon]) => <Link key={stage} href={"/dashboard/pipeline?step=" + stage} className="flex items-center gap-3 rounded-lg px-2 py-3 hover:bg-muted/40"><Icon size={17} className="text-muted-foreground" /><span className="flex-1 text-sm font-medium">{label}</span><span className="font-semibold tabular-nums">{count(stage)}</span><ArrowUpRight size={14} className="text-muted-foreground" /></Link>)}</section>
      </div>
    </>}
  </section>;
}
