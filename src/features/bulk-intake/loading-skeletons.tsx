import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function LoadingRegion({ label, className, children }: {
  label: string; className?: string; children: ReactNode;
}) {
  return <div role="status" aria-label={label} className={className}>
    <div aria-hidden="true">{children}</div>
  </div>;
}

export function ResultRowsSkeleton({ label, columns = 4, rows = 5 }: {
  label: string; columns?: number; rows?: number;
}) {
  return <LoadingRegion label={label}>
    <div className="divide-y border-t">
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="grid h-14 items-center gap-4 px-4"
          style={{ gridTemplateColumns: `minmax(0, 1.6fr) repeat(${columns - 1}, minmax(0, 1fr))` }}>
          {Array.from({ length: columns }, (_, column) => (
            <Skeleton className={cn("h-4 motion-reduce:animate-none", column === 0 ? "w-4/5" : "w-2/3")} key={column} />
          ))}
        </div>
      ))}
    </div>
  </LoadingRegion>;
}

export function DocumentDetailSkeleton({ label = "Loading document" }: { label?: string }) {
  return <LoadingRegion label={label}>
    <div className="space-y-5">
      <div className="space-y-2">
        <Skeleton className="h-7 w-52 max-w-full motion-reduce:animate-none" />
        <Skeleton className="h-4 w-32 motion-reduce:animate-none" />
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="space-y-4 rounded-xl border bg-card p-5">
          <Skeleton className="h-5 w-32 motion-reduce:animate-none" />
          <Skeleton className="h-10 w-full motion-reduce:animate-none" />
          <Skeleton className="h-20 w-full motion-reduce:animate-none" />
          <Skeleton className="h-9 w-28 motion-reduce:animate-none" />
        </div>
        <div className="rounded-xl border bg-card p-4">
          <Skeleton className="mx-auto h-72 w-full max-w-xs motion-reduce:animate-none" />
        </div>
      </div>
    </div>
  </LoadingRegion>;
}

export function SourcePreviewSkeleton() {
  return <Skeleton role="status" aria-label="Loading source page"
    className="mx-auto h-72 w-full max-w-xs motion-reduce:animate-none" />;
}
