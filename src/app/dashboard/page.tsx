"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarClock,
  CheckCheck,
  ClipboardCheck,
  FileUp,
  PhoneCall,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorNotice, PageIntro, useResource } from "@/features/dashboard/ui";
import { matchQueue, usePhase2Summary, workspacePath } from "@/features/bulk-intake/workspace";
import { useBusiness } from "@/features/dashboard/business-context";
import { authClient } from "@/lib/auth/client";

type PipelineSummary = { counts: Record<string, number>; openings: { id: string; title: string }[] };

const stages = [
  ["review", "stageReview"],
  ["shortlisted", "stageShortlisted"],
  ["waiting", "stageWaiting"],
  ["scheduled", "stageScheduled"],
  ["screening_review", "stageScreeningReview"],
  ["interview", "stageInterview"],
] as const;

function greetingKey(hour: number) {
  return hour < 12 ? "greetingMorning" : hour < 18 ? "greetingAfternoon" : "greetingEvening";
}

function AttentionRow({ icon, label, href, action }: { icon: ReactNode; label: string; href: string; action: string }) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-3 border-t px-4 py-3 text-sm first:border-t-0 hover:bg-muted/45"
      >
        <span className="text-muted-foreground" aria-hidden="true">{icon}</span>
        <span className="min-w-0 flex-1">{label}</span>
        <span className="inline-flex items-center gap-1 font-medium">
          {action}
          <ArrowUpRight size={14} aria-hidden="true" />
        </span>
      </Link>
    </li>
  );
}

export default function OverviewPage() {
  const { t } = useTranslation("dashboard");
  const { business } = useBusiness();
  const session = authClient.useSession();
  const pipeline = useResource<PipelineSummary>("/ats/pipeline?limit=1", { poll: true });
  const matches = usePhase2Summary(true);
  const counts = pipeline.data?.counts;
  const readyMatches = matches.data?.ready_for_hr ?? counts?.review ?? 0;
  const canUpload = Boolean(business && business.role !== "viewer");
  const hour = Number(
    new Intl.DateTimeFormat("en-IN", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(new Date()),
  );
  const firstName = session.data?.user?.name?.trim().split(/\s+/)[0];
  const title = firstName ? t(`home.${greetingKey(hour)}`, { name: firstName }) : t("home.greetingFallback");

  const attention = counts
    ? [
        { key: "matches", n: readyMatches, icon: <ClipboardCheck size={16} />, href: matchQueue(), label: "matchesReady", action: "actionReview" },
        { key: "shortlisted", n: counts.shortlisted ?? 0, icon: <Users size={16} />, href: "/dashboard/pipeline?step=shortlisted", label: "shortlistedReady", action: "actionOpen" },
        { key: "screening_review", n: counts.screening_review ?? 0, icon: <PhoneCall size={16} />, href: "/dashboard/pipeline?step=screening_review", label: "screeningsReady", action: "actionReview" },
        { key: "waiting", n: counts.waiting ?? 0, icon: <CalendarClock size={16} />, href: "/dashboard/pipeline?step=waiting", label: "notBooked", action: "actionOpen" },
        { key: "interview", n: counts.interview ?? 0, icon: <Users size={16} />, href: "/dashboard/pipeline?step=interview", label: "interviewReady", action: "actionOpen" },
      ].filter((item) => item.n > 0)
    : [];
  const total = counts ? stages.reduce((sum, [step]) => sum + (counts[step] ?? 0), 0) : 0;
  const max = counts ? Math.max(1, ...stages.map(([step]) => counts[step] ?? 0)) : 1;
  const empty = counts !== undefined && total === 0 && readyMatches === 0;

  return (
    <section className="space-y-6">
      <PageIntro
        title={title}
        description={t("home.description")}
        actions={canUpload && (
          <Button nativeButton={false} render={<Link href="/dashboard/openings/new" />}>
            <BriefcaseBusiness size={16} /> {t("home.createOpening")}
          </Button>
        )}
      />
      {canUpload && <nav aria-label="Hiring shortcuts" className="flex flex-wrap gap-2">
        <Button nativeButton={false} variant="outline" render={<Link href={workspacePath + "?kind=cv"} />}><FileUp size={16} /> Upload CVs</Button>
        <Button nativeButton={false} variant="outline" render={<Link href={workspacePath + "?kind=jd"} />}><FileUp size={16} /> Upload JDs</Button>
        <Button nativeButton={false} variant="outline" render={<Link href="/dashboard/pipeline" />}>Open pipeline <ArrowUpRight size={14} /></Button>
      </nav>}
      {pipeline.isError && <ErrorNotice error={pipeline.error} retry={() => void pipeline.refetch()} retrying={pipeline.isFetching} />}
      {pipeline.isPending && <Skeleton className="h-64 w-full rounded-xl" />}
      {empty && (
        <EmptyState
          icon={<FileUp />}
          title={t("home.emptyTitle")}
          description={t("home.emptyDescription")}
          action={canUpload ? (
            <Button nativeButton={false} render={<Link href={workspacePath + "?kind=cv"} />}>
              <FileUp size={16} /> {t("home.emptyUpload")}
            </Button>
          ) : undefined}
        />
      )}
      {counts && !empty && (
        <>
          <div className="overflow-hidden rounded-xl border bg-card">
            <h2 className="px-4 py-3 text-sm font-medium text-muted-foreground">{t("home.attention")}</h2>
            {attention.length === 0 ? (
              <p className="flex items-center gap-2 border-t px-4 py-3 text-sm text-muted-foreground">
                <CheckCheck size={16} aria-hidden="true" /> {t("home.allClear")}
              </p>
            ) : (
              <ul>
                {attention.map((item) => (
                  <AttentionRow
                    key={item.key}
                    icon={item.icon}
                    href={item.href}
                    action={t(`home.${item.action}`)}
                    label={t(`home.${item.label}`, { count: item.n })}
                  />
                ))}
              </ul>
            )}
          </div>
          <div className="rounded-xl border bg-card p-4">
            <h2 className="text-sm font-medium">{t("home.stages")}</h2>
            <p className="text-sm text-muted-foreground">{t("home.stagesHint")}</p>
            <ol className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-6">
              {stages.map(([step, label]) => {
                const n = counts[step] ?? 0;
                return (
                  <li key={step}>
                    <Link
                      href={"/dashboard/pipeline?step=" + step}
                      className="group flex flex-col gap-2 rounded-lg p-2 hover:bg-muted/45"
                    >
                      <span className="flex h-16 items-end rounded bg-muted/50">
                        <span
                          className="w-full rounded bg-primary/80 transition-colors group-hover:bg-primary"
                          style={{ height: `${n === 0 ? 0 : Math.max(6, Math.round((n / max) * 100))}%` }}
                        />
                      </span>
                      <span className="text-2xl font-semibold tabular-nums">{n}</span>
                      <span className="text-xs text-muted-foreground">{t(`home.${label}`)}</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </div>
        </>
      )}
    </section>
  );
}
