import type { ReactNode } from "react";

export function ComingSoon({
  badge,
  title,
  description,
  points,
  note,
  actions,
}: {
  badge: string;
  title: string;
  description: string;
  points: readonly string[];
  note?: string;
  actions?: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-dashed bg-card p-6" aria-labelledby="coming-soon-title">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="coming-soon-title" className="text-lg font-semibold">{title}</h2>
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">{badge}</span>
      </div>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{description}</p>
      <ol className="mt-4 max-w-2xl list-decimal space-y-2 pl-5 text-sm">
        {points.map((point) => <li key={point}>{point}</li>)}
      </ol>
      {note && <p className="mt-4 max-w-2xl text-sm text-muted-foreground">{note}</p>}
      {actions && <div className="mt-4 flex flex-wrap gap-2">{actions}</div>}
    </section>
  );
}
