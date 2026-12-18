import { cn } from "@/lib/utils";

export function OpeningMetrics({ counts, overview = false }: {
  counts?: Record<string, number>;
  overview?: boolean;
}) {
  if (!counts) return null;
  const review = (counts.review ?? 0) + (counts.screening_review ?? 0);
  const progressing = (counts.shortlisted ?? 0) + (counts.waiting ?? 0)
    + (counts.scheduled ?? 0) + (counts.interview ?? 0);
  const closed = counts.closed ?? 0;
  const total = review + progressing + closed;
  const parts = [
    ["In progress", progressing, "bg-emerald-500"],
    ["Needs review", review, "bg-amber-500"],
    ["Closed", closed, "bg-muted-foreground/40"],
  ] as const;
  return <div className={overview ? "rounded-2xl border bg-card px-5 py-4" : undefined}>
    <div className="flex h-2 overflow-hidden rounded-full bg-muted"
      role="img" aria-label={`${progressing} in progress, ${review} need review, ${closed} closed`}>
      {total > 0 && parts.map(([label, value, tone]) =>
        <span key={label} className={tone} style={{ width: `${value / total * 100}%` }} />)}
    </div>
    <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div>
        <dt className="text-xs text-muted-foreground">Applicants</dt>
        <dd className={cn("font-semibold tabular-nums", overview ? "text-2xl" : "text-lg")}>{total}</dd>
      </div>
      {parts.map(([label, value, tone]) => <div key={label}>
        <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className={cn("size-2 shrink-0 rounded-full", tone)} />{label}
        </dt>
        <dd className={cn("font-semibold tabular-nums", overview ? "text-2xl" : "text-lg")}>{value}</dd>
      </div>)}
    </dl>
  </div>;
}
