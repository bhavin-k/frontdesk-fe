import { CircleCheck, LoaderCircle } from "lucide-react";

export function ProgressCard({ done, total, title, hint, active }: {
  done: number; total: number; title: string; hint: string; active: boolean;
}) {
  const percent = total > 0 ? Math.round(done / total * 100) : 0;
  return <section aria-label={title} className="space-y-3 rounded-xl border bg-card p-5">
    <div className="flex items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
        {active ? <LoaderCircle size={20} className="motion-safe:animate-spin" aria-hidden="true" /> : <CircleCheck size={20} aria-hidden="true" />}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold">{title}</h2>
        <p role="status" className="text-sm text-muted-foreground">{hint}</p>
      </div>
      <strong className="text-lg tabular-nums">{percent}%</strong>
    </div>
    <div role="progressbar" aria-label={title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
      className="h-2 overflow-hidden rounded-full bg-muted">
      <div className="h-full rounded-full bg-primary motion-safe:transition-[width] motion-safe:duration-300" style={{ width: percent + "%" }} />
    </div>
  </section>;
}
