"use client";

import Link from "next/link";
import { ArrowUpRight, BriefcaseBusiness, FileUp, Workflow } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageIntro, useResource } from "@/features/dashboard/ui";
import { workspacePath } from "@/features/bulk-intake/workspace";
import { steps } from "@/features/ats/pipeline";

type PipelineSummary = { counts: Record<string, number>; openings: { id: string; title: string }[] };

export default function OverviewPage() {
  const pipeline = useResource<PipelineSummary>("/ats/pipeline?limit=1", { poll: true });
  return <section className="space-y-6">
    <PageIntro title="Hiring overview" description="Open a role, review matches, and see who is ready for screening."
      actions={<Button render={<Link href="/dashboard/openings/new" />}><BriefcaseBusiness size={16} /> Create opening</Button>} />
    <nav aria-label="Hiring shortcuts" className="flex flex-wrap gap-2">
      <Button variant="outline" render={<Link href={workspacePath + "?kind=cv"} />}><FileUp size={16} /> Upload CVs</Button>
      <Button variant="outline" render={<Link href={workspacePath + "?kind=jd"} />}><FileUp size={16} /> Upload JDs</Button>
      <Button variant="outline" render={<Link href="/dashboard/pipeline" />}><Workflow size={16} /> Open ATS</Button>
    </nav>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {steps.filter(([value]) => value !== "closed").map(([value, label]) =>
        <Link key={value} href={"/dashboard/pipeline?step=" + value}
          className="rounded-xl border bg-card p-4 transition-colors hover:bg-muted/45">
          <div className="flex justify-between gap-2 text-sm font-medium">{label}<ArrowUpRight size={16} aria-hidden="true" /></div>
          <p className="mt-3 text-3xl font-semibold tabular-nums">{pipeline.data ? pipeline.data.counts[value] ?? 0 : "—"}</p>
        </Link>)}
    </div>
  </section>;
}
