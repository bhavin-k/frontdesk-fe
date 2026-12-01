"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  CircleCheck,
  Download,
  Ellipsis,
  ExternalLink,
  FileText,
  Phone,
  Plus,
  Sparkles,
  Users,
  Video,
} from "lucide-react";
import copy from "../../../public/locales/en/candidate-detail.json";
import rankingCopy from "../../../public/locales/en/ranking.json";
import workspaceCopy from "../../../public/locales/en/workspace.json";
import dashboardCopy from "../../../public/locales/en/dashboard.json";

const dashboardStatus = dashboardCopy.status as Record<string, string>;
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { TableCardSkeleton } from "@/components/loading-skeletons";
import { ErrorNotice, StatusBadge, useResource } from "@/features/dashboard/ui";
import { useBusiness } from "@/features/dashboard/business-context";
import {
  CandidateContactCard,
  CurrentMatch,
} from "@/features/dashboard/candidates";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  api,
  displayTime,
  recruitmentQueryKey,
} from "@/features/recruitment/api";
import type {
  CandidateSummary,
  Resume,
} from "@/features/recruitment/intake/types";
import type { MatchResponse, Page } from "@/features/recruitment/types";
import {
  CandidateActivity,
  CandidateApplications,
} from "./candidate-workspace";
import { ApplicationRankings, type Ranking } from "./ranking";
import { useWorkspaceAction } from "./hooks";
import { StageMove } from "./pipeline";
import { transitions, type Activity, type HiringApplication } from "./types";

type Interview = {
  id: string;
  mode: string;
  status: string;
  starts_at: string;
  ends_at: string;
  location: string;
  questions: string[];
  scorecards: {
    id: string;
    summary: string;
    recommendation: string;
    created_at: string;
    criteria: { criterion: string; rating: number; evidence: string }[];
  }[];
};
type Context = {
  job_revision: number | null;
  resume_version: number | null;
  application_count: number;
  active_application_count: number;
  questions: string[];
  interviews: Interview[];
  screenings: {
    id: string;
    status: string;
    reason: string;
    created_at: string;
  }[];
  interviews_has_more: boolean;
  screenings_has_more: boolean;
  capabilities: { ai_phone: boolean; video_recording: boolean };
};
const tabs = [
  "overview",
  "insights",
  "phone",
  "questions",
  "video",
  "assessment",
  "activity",
  "details",
  "report",
] as const;
type Tab = (typeof tabs)[number];
const stageName = (value: string) =>
  (workspaceCopy.stages as Record<string, string>)[value] ??
  value.replaceAll("_", " ");
const initials = (name: string | null | undefined) =>
  (name ?? "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]!.toUpperCase())
    .join("") || "?";
const sectionName = (value: string) =>
  (rankingCopy as Record<string, string>)[value] ?? value.replaceAll("_", " ");
const cleanURL = (value: unknown, linkedin = false) => {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      (!linkedin || /(^|\.)linkedin\.com$/.test(url.hostname))
      ? url.href
      : null;
  } catch {
    return null;
  }
};

function Panel({
  title,
  icon: Icon,
  action,
  children,
}: {
  title: string;
  icon?: typeof FileText;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="min-w-0">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide">
          {Icon && (
            <span className="flex size-7 items-center justify-center rounded-lg border bg-muted">
              <Icon className="size-3.5" />
            </span>
          )}
          {title}
        </CardTitle>
        {action}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">{children}</CardContent>
    </Card>
  );
}
function Hint({ children }: { children: ReactNode }) {
  return <p className="text-sm leading-6 text-muted-foreground">{children}</p>;
}

function ResumePreview({ uploadId }: { uploadId: string | null }) {
  const { base } = useBusiness();
  const source =
    uploadId && base
      ? `/api/recruitment${base}/cv-uploads/${uploadId}/file`
      : null;
  const [preview, setPreview] = useState<{ url: string; type: string } | null>(
    null,
  );
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setPreview(null);
    setFailed(false);
    if (!source) return;
    const controller = new AbortController();
    let objectURL: string | undefined;
    fetch(source, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        if (!["application/pdf", "image/png", "image/jpeg"].includes(blob.type))
          throw new Error();
        objectURL = URL.createObjectURL(blob);
        setPreview({ url: objectURL, type: blob.type });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      if (objectURL) URL.revokeObjectURL(objectURL);
    };
  }, [source]);
  return (
    <Panel
      title={copy.resume}
      icon={FileText}
      action={
        source && (
          <div className="flex flex-wrap gap-2">
            <Button
              nativeButton={false}
              variant="ghost"
              size="icon-sm"
              render={<a href={source} download aria-label={copy.download} />}
            >
              <Download />
            </Button>
            {preview?.type === "application/pdf" && (
              <Button
                nativeButton={false}
                variant="outline"
                size="sm"
                render={
                  <a
                    href={preview.url}
                    aria-label={copy.open}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
              >
                <ExternalLink />
                {copy.open}
              </Button>
            )}
          </div>
        )
      }
    >
      {source ? (
        <>
          {!preview && !failed && <Hint>{copy.loading}</Hint>}
          {failed && <Hint>{copy.previewError}</Hint>}
          {preview && (
            <iframe
              title={copy.resume}
              src={preview.url}
              className="h-[620px] w-full rounded-xl border bg-muted xl:h-[820px]"
            />
          )}
        </>
      ) : (
        <Hint>{copy.noResume}</Hint>
      )}
    </Panel>
  );
}

function Profile({ person }: { person: CandidateSummary }) {
  const profile = person.profile;
  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <CandidateContactCard
        key={`${person.id}:${person.contact_revision}`}
        candidate={person}
      />
      <Panel title={copy.profile}>
        <h3 className="font-medium">{copy.summaryProfile}</h3>
        <Hint>{profile.summary || copy.missingProfile}</Hint>
        {(
          [
            "skills",
            "technologies",
            "education",
            "certifications",
            "languages",
          ] as const
        ).map((key) => (
          <section key={key} className="space-y-2">
            <h3 className="font-medium">{copy[key]}</h3>
            <div className="flex flex-wrap gap-2">
              {profile[key]?.length ? (
                profile[key]!.map((value, index) => (
                  <Badge key={index} variant="neutral">
                    {value}
                  </Badge>
                ))
              ) : (
                <Hint>{copy.missingProfile}</Hint>
              )}
            </div>
          </section>
        ))}
        <h3 className="font-medium">{copy.work_history}</h3>
        {profile.work_history?.length ? (
          profile.work_history.map((work, index) => (
            <article key={index} className="border-l-2 pl-4">
              <p className="font-medium">
                {work.title} · {work.company}
              </p>
              <Hint>
                {work.years} {copy.years}
              </Hint>
              <p className="mt-2 whitespace-pre-wrap text-sm">{work.summary}</p>
            </article>
          ))
        ) : (
          <Hint>{copy.missingProfile}</Hint>
        )}
      </Panel>
      {!!person.contact_history?.length && (
        <Panel title={copy.activity}>
          {person.contact_history.map((event) => (
            <article key={event.revision}>
              <p className="text-sm">{event.reason}</p>
              <Hint>{displayTime(event.created_at)}</Hint>
            </article>
          ))}
        </Panel>
      )}
    </div>
  );
}

function History({ id }: { id: string }) {
  const { base } = useBusiness();
  const [offset, setOffset] = useState(0);
  const history = useResource<Page<Resume>>(
    `/candidates/${id}/resumes?limit=20&offset=${offset}`,
  );
  return (
    <Panel title={copy.history}>
      {history.error && <ErrorNotice error={history.error} />}
      {history.isPending ? (
        <TableCardSkeleton />
      ) : !history.data?.items.length ? (
        <Hint>{copy.noHistory}</Hint>
      ) : (
        history.data.items.map((resume) => (
          <div
            key={resume.id}
            className="flex flex-wrap items-center justify-between gap-3 border-b pb-3"
          >
            <div>
              <p className="text-sm">
                {copy.received}: {displayTime(resume.source_received_at)}
              </p>
              <Hint>
                {resume.current ? copy.current : `v${resume.version}`}
              </Hint>
            </div>
            <Button
              nativeButton={false}
              variant="outline"
              size="sm"
              render={
                <a
                  href={`/api/recruitment${base}/cv-uploads/${resume.upload_id}/file`}
                  aria-label={copy.download}
                  download
                />
              }
            >
              {copy.download}
            </Button>
          </div>
        ))
      )}
      <div className="flex gap-2">
        <Button
          variant="outline"
          disabled={!offset}
          onClick={() => setOffset(offset - 20)}
        >
          {copy.previous}
        </Button>
        <Button
          variant="outline"
          disabled={history.data?.items.length !== 20}
          onClick={() => setOffset(offset + 20)}
        >
          {copy.next}
        </Button>
      </div>
    </Panel>
  );
}

function Sections({ ranking }: { ranking: Ranking | null }) {
  return (
    <Panel title={copy.sections}>
      {!ranking?.result ? (
        <Hint>{copy.notRanked}</Hint>
      ) : (
        <>
          <Hint>
            {copy.recorded}: {displayTime(ranking.created_at)}
          </Hint>
          {ranking.mode === "fake" && <Hint>{copy.test}</Hint>}
          {ranking.result.provisional && <Hint>{copy.partial}</Hint>}
          {ranking.result.sections.map((section) => (
            <article
              key={section.section}
              className="space-y-3 rounded-xl border p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">
                  {sectionName(section.section)}
                </h3>
                <span className="shrink-0 text-sm tabular-nums">
                  {ranking.mode === "fake" || section.rating === null
                    ? copy.unassessed
                    : `${section.rating}/5`}
                </span>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-6">
                {section.reason}
              </p>
              {section.evidence.map((e, index) => (
                <blockquote
                  key={index}
                  className="border-l-2 border-primary/40 pl-3 text-sm text-muted-foreground"
                >
                  {e.quote}
                  <footer className="mt-1 text-xs">
                    {copy.page} {e.page}
                  </footer>
                </blockquote>
              ))}
            </article>
          ))}
        </>
      )}
    </Panel>
  );
}

function InterviewAssessments({ interviews }: { interviews: Interview[] }) {
  return (
    <Panel title={copy.scorecards}>
      {!interviews.some((i) => i.scorecards.length) && (
        <Hint>{copy.noScorecards}</Hint>
      )}
      {interviews.flatMap((i) =>
        i.scorecards.map((card) => (
          <article key={card.id} className="space-y-3 rounded-xl border p-4">
            <div className="flex flex-wrap justify-between gap-2">
              <h3 className="font-medium">{copy.human}</h3>
              <Badge variant="neutral">
                {card.recommendation.replaceAll("_", " ")}
              </Badge>
            </div>
            <Hint>{displayTime(i.starts_at)}</Hint>
            <p className="whitespace-pre-wrap text-sm">{card.summary}</p>
            {card.criteria.map((criterion, index) => (
              <div key={index}>
                <p className="text-sm font-medium">
                  {criterion.criterion.replaceAll("_", " ")} ·{" "}
                  {criterion.rating}/5
                </p>
                <Hint>{criterion.evidence}</Hint>
              </div>
            ))}
          </article>
        )),
      )}
    </Panel>
  );
}

function downloadReport(
  data: Record<string, unknown>,
  format: "html" | "json",
) {
  const escape = (value: string) =>
    value.replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char]!,
    );
  const render = (value: unknown): string =>
    value === null || value === undefined
      ? "<span>—</span>"
      : Array.isArray(value)
        ? `<ol>${value.map((v) => `<li>${render(v)}</li>`).join("")}</ol>`
        : typeof value === "object"
          ? `<dl>${Object.entries(value)
              .map(
                ([k, v]) =>
                  `<dt>${escape(k.replaceAll("_", " "))}</dt><dd>${render(v)}</dd>`,
              )
              .join("")}</dl>`
          : escape(String(value));
  const html = `<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Candidate report</title><style>body{font:15px/1.6 system-ui;margin:40px;max-width:1000px;color:#17202b}dt{font-weight:600;margin-top:12px}dd{margin-left:16px;overflow-wrap:anywhere}li{margin-bottom:12px}h1{border-bottom:2px solid #167aa5;padding-bottom:15px}@media print{body{margin:0;font-size:11px}article{break-inside:avoid}}</style><h1>${copy.report}</h1>${render(data)}</html>`;
  const url = URL.createObjectURL(
    new Blob([format === "html" ? html : JSON.stringify(data, null, 2)], {
      type: format === "html" ? "text/html;charset=utf-8" : "application/json",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `candidate-report.${format}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

type CandidateWorkspace = {
  person: CandidateSummary;
  applications: Page<HiringApplication>;
  application_id: string | null;
  context: unknown;
  rankings: Page<Ranking> | null;
  match: MatchResponse | null;
  activity: Activity;
};

/**
 * Loads the candidate page's first data in one request and seeds the per-part caches the
 * page components read, so they don't fetch one after another on first load. Later
 * refreshes still use the per-part endpoints.
 */
function useCandidateWorkspaceReady(id: string, requested: string | null): boolean {
  const { base, userId } = useBusiness();
  const cache = useQueryClient();
  const key = (path: string) => recruitmentQueryKey(userId, base, path);
  const personKey = key(`/candidates/${id}`);
  const applicationsKey = key(
    `/candidates/${id}/applications?limit=100&offset=0`,
  );
  const hasCoreData =
    cache.getQueryData(personKey) !== undefined &&
    cache.getQueryData(applicationsKey) !== undefined;
  const workspace = useQuery({
    queryKey: key(`candidate-workspace:${id}:${requested ?? ""}`),
    enabled: !!base && !hasCoreData,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => {
      const query = requested
        ? `?application_id=${encodeURIComponent(requested)}`
        : "";
      const data = await api<CandidateWorkspace>(
        `${base}/candidates/${id}/workspace${query}`,
        {},
        signal,
      );
      signal.throwIfAborted();
      cache.setQueryData(personKey, data.person);
      cache.setQueryData(applicationsKey, data.applications);
      cache.setQueryData(key(`/candidates/${id}/activity`), data.activity);
      const app = data.application_id;
      cache.setQueryData(
        key(`/candidates/${id}/detail-context${app ? `?application_id=${app}` : ""}`),
        data.context,
      );
      if (app) {
        if (data.rankings)
          cache.setQueryData(
            key(`/applications/${app}/rankings?limit=1&offset=0`),
            data.rankings,
          );
        if (data.match)
          cache.setQueryData(key(`/applications/${app}/match-results`), data.match);
      }
      return true;
    },
  });
  // A warm visit uses the per-resource caches and their normal revalidation.
  return hasCoreData || workspace.isSuccess || workspace.isError;
}

export function CandidateDetailPage({ id }: { id: string }) {
  const params = useSearchParams();
  // If the combined read fails, the page falls back to loading each part on its own.
  const ready = useCandidateWorkspaceReady(id, params.get("application"));
  const person = useResource<CandidateSummary>(`/candidates/${id}`, {
    enabled: ready,
  });
  return (
    <div className="flex min-w-0 flex-col gap-5">
      {!person.data && (
        <Link
          href="/dashboard/candidates"
          className="flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          {copy.back}
        </Link>
      )}
      {person.error && (
        <ErrorNotice error={person.error} retry={() => void person.refetch()} />
      )}
      {!ready || person.isPending ? (
        <TableCardSkeleton />
      ) : (
        person.data && (
          <Detail
            key={`${id}:${params.get("application")}:${params.get("tab")}`}
            person={person.data}
          />
        )
      )}
    </div>
  );
}

function Detail({ person }: { person: CandidateSummary }) {
  const params = useSearchParams();
  const [selected, setSelected] = useState(params.get("application") ?? "");
  const apps = useResource<Page<HiringApplication>>(
    `/candidates/${person.id}/applications?limit=100&offset=0`,
    { poll: 30000 },
  );
  const items = apps.data?.items ?? [];
  const application =
    (selected ? items.find((app) => app.id === selected) : items[0]) ?? null;
  if (apps.isPending) return <TableCardSkeleton />;
  // A failed application read must not hide the candidate profile, CV or tabs.
  return (
    <ApplicationDetail
      key={application?.id ?? "unassigned"}
      person={person}
      application={application}
      applications={items}
      applicationsError={apps.error}
      retryApplications={() => void apps.refetch()}
      select={setSelected}
    />
  );
}

function Stepper({ completed }: { completed: boolean[] }) {
  const current = completed.findIndex((done) => !done);
  return (
    <div className="overflow-x-auto pb-1">
      <ol aria-label={copy.progress} className="grid min-w-[780px] grid-cols-8">
        {copy.milestones.map((label, index) => {
          const done = completed[index];
          const active = index === current;
          return (
            <li
              key={label}
              className="relative flex flex-col items-center gap-2.5 px-2 text-center"
            >
              {index < 7 && (
                <span
                  aria-hidden
                  className={`absolute left-1/2 top-3 h-0.5 w-full ${done && completed[index + 1] ? "bg-primary" : done ? "bg-primary/60" : "bg-border"}`}
                />
              )}
              <span
                className={`relative z-10 flex size-6 items-center justify-center rounded-full text-[11px] font-semibold ${
                  done
                    ? "bg-primary text-primary-foreground"
                    : active
                      ? "border-2 border-primary bg-card text-foreground ring-4 ring-primary/10"
                      : "border bg-card text-muted-foreground"
                }`}
              >
                {done ? <Check className="size-3.5" /> : index + 1}
              </span>
              <span
                className={`text-[10px] font-semibold uppercase leading-4 tracking-wide ${done || active ? "text-foreground" : "text-muted-foreground"}`}
              >
                {label}
                <span className="sr-only">
                  {done ? copy.recordedStep : copy.notRecordedStep}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function StatCard({
  label,
  value,
  unit,
  detail,
  pill,
  icon: Icon,
  onClick,
}: {
  label: string;
  value: string;
  unit?: string;
  detail?: string;
  pill?: string;
  icon: typeof FileText;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex min-w-0 flex-col rounded-2xl border bg-card p-5 text-left shadow-xs transition-colors hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
        <Icon className="size-3.5 shrink-0" />
      </span>
      <span className="mt-3 flex items-baseline gap-1.5">
        <strong className="text-3xl font-bold tabular-nums tracking-tight">
          {value}
        </strong>
        {unit && (
          <span className="text-sm text-muted-foreground">{unit}</span>
        )}
      </span>
      {detail && (
        <span className="mt-2 text-xs font-medium text-foreground/80">
          {detail}
        </span>
      )}
      {pill && (
        <span className="mt-2 w-fit rounded-md border bg-muted px-2 py-0.5 text-[11px] font-medium">
          {pill}
        </span>
      )}
    </button>
  );
}

function EvaluationSummary({
  text,
  recommendation,
  notes,
  openAssessment,
}: {
  text: string;
  recommendation: string | null;
  notes: ReactNode;
  openAssessment: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const long = text.length > 320;
  return (
    <Panel
      title={copy.summary}
      icon={Sparkles}
      action={
        <div className="flex flex-wrap items-center gap-3">
          {recommendation && (
            <span className="rounded-full border bg-muted px-2.5 py-0.5 text-xs">
              • {copy.recommendation}: {recommendation}
            </span>
          )}
          <button
            onClick={openAssessment}
            className="flex items-center gap-1 text-xs font-semibold underline-offset-4 hover:underline"
          >
            {copy.fullAssessment}
            <ExternalLink className="size-3" />
          </button>
        </div>
      }
    >
      <p
        className={`whitespace-pre-wrap text-sm leading-7 ${!expanded && long ? "line-clamp-3" : ""}`}
      >
        {text}
      </p>
      {long && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex w-fit items-center gap-1 text-xs font-semibold"
        >
          {expanded ? copy.readLess : copy.readMore}
          <ChevronDown
            className={`size-3 transition-transform ${expanded ? "rotate-180" : ""}`}
          />
        </button>
      )}
      {notes}
    </Panel>
  );
}

function EvidenceList({
  title,
  items,
  empty,
  tone,
}: {
  title: string;
  items: string[];
  empty: string;
  tone: "strength" | "gap";
}) {
  return (
    <section
      className={`min-w-0 rounded-2xl border p-5 ${tone === "strength" ? "bg-muted/40" : "border-dashed bg-card"}`}
    >
      <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide">
        {tone === "strength" ? (
          <CircleCheck className="size-4" />
        ) : (
          <span aria-hidden className="size-2 rounded-full bg-foreground" />
        )}
        {title}
      </h3>
      {items.length ? (
        <ul className="mt-4 space-y-3 text-sm leading-6">
          {items.map((item, index) => (
            <li key={index} className="flex gap-2.5">
              <span
                aria-hidden
                className="mt-2.5 size-1.5 shrink-0 rounded-full bg-foreground/70"
              />
              <span className="min-w-0">{item}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm leading-6 text-muted-foreground">{empty}</p>
      )}
    </section>
  );
}

function ApplicationDetail({
  person,
  application: app,
  applications,
  applicationsError,
  retryApplications,
  select,
}: {
  person: CandidateSummary;
  application: HiringApplication | null;
  applications: HiringApplication[];
  applicationsError: Error | null;
  retryApplications: () => void;
  select: (id: string) => void;
}) {
  const params = useSearchParams();
  const requestedTab = params.get("tab") ?? "";
  const [tab, setTab] = useState<Tab>(
    (tabs as readonly string[]).includes(requestedTab)
      ? (requestedTab as Tab)
      : ["applications", "history"].includes(requestedTab)
        ? "details"
        : "overview",
  );
  const [move, setMove] = useState<string | null>(null);
  const action = useWorkspaceAction();
  const context = useResource<Context>(
    `/candidates/${person.id}/detail-context${app ? `?application_id=${app.id}` : ""}`,
    { poll: 30000 },
  );
  const rankings = useResource<Page<Ranking>>(
    `/applications/${app?.id}/rankings?limit=1&offset=0`,
    {
      enabled: !!app,
      // Poll quickly only while a ranking is queued or running.
      poll: (data) =>
        ["queued", "running"].includes(data?.items[0]?.state ?? "") ? 5000 : 60000,
    },
  );
  const match = useResource<MatchResponse>(
    `/applications/${app?.id}/match-results`,
    { enabled: !!app },
  );
  const activity = useResource<Activity>(`/candidates/${person.id}/activity`);
  const latest = rankings.data?.items[0] ?? null;
  const ranking = latest?.state === "completed" ? latest : null;
  const outdated =
    !!ranking &&
    !!context.data &&
    (ranking.job_revision !== context.data.job_revision ||
      ranking.resume_version !== context.data.resume_version);
  const result = ranking?.mode !== "fake" && !outdated ? ranking?.result : null;
  const role = match.data?.evaluation?.roles.find(
    (role) => role.opening_id === app?.opening_id,
  );
  const evaluated = role?.state === "completed" ? role : null;
  const profileMode = match.data?.evaluation?.processing_config?.provider_mode;
  const summary = outdated
    ? copy.outdated
    : (result?.sections.find((s) => s.section === "holistic")?.reason ??
      evaluated?.reason);
  const strengths = result
    ? result.sections
        .filter((s) => s.rating !== null && s.rating >= 4)
        .map((s) => `${sectionName(s.section)}: ${s.reason}`)
    : (evaluated?.match_result?.matched ?? []);
  const gaps = result
    ? result.sections
        .filter((s) => s.rating === null || s.rating <= 2)
        .map((s) => `${sectionName(s.section)}: ${s.reason}`)
    : (evaluated?.match_result?.missing ?? []);
  const recommendation =
    evaluated?.recommendation === "recommended_shortlist"
      ? copy.yes
      : evaluated?.recommendation === "recommended_rejection"
        ? copy.no
        : null;
  const interviews = context.data?.interviews ?? [];
  const screenings = context.data?.screenings ?? [];
  const events =
    activity.data?.events.filter((e) => e.application_id === app?.id) ?? [];
  const completed = [
    !!app,
    (!!result && result.score !== null) || evaluated?.score != null,
    !!screenings.length,
    screenings.some((s) => s.status === "BOOKED" || s.status === "CLOSED"),
    !!interviews.length,
    interviews.some((i) => i.status === "completed"),
    app?.stage === "offer" ||
      app?.stage === "hired" ||
      events.some((e) => e.to === "offer"),
    app?.stage === "hired",
  ];
  const upload = app ? app.upload_id : person.latest_upload_id;
  const linked = cleanURL(
    (person.profile as Record<string, unknown>).linkedin_url ??
      (person.profile as Record<string, unknown>).linkedin,
    true,
  );
  const rankedScore =
    result?.score !== null && result?.score !== undefined ? result.score : null;
  const matchScore = evaluated?.score ?? null;
  const resumeScore = rankedScore ?? matchScore;
  const completedInterviews = interviews.filter(
    (i) => i.status === "completed",
  ).length;
  const latestScreening = screenings[0];
  const reportData = {
    generated_at: new Date().toISOString(),
    candidate: person.profile,
    selected_application: app,
    ranking: latest,
    matching_assessment: role ?? null,
    interviews,
    screening_coordination: screenings,
    capabilities: context.data?.capabilities,
    activity: activity.data,
    scope: {
      interviews_has_more: context.data?.interviews_has_more,
      screenings_has_more: context.data?.screenings_has_more,
      activity: "Latest retained activity returned by the activity endpoint",
    },
  };
  const reportReady =
    !!context.data &&
    !!activity.data &&
    (!app || (!!rankings.data && !!match.data)) &&
    !context.error &&
    !activity.error &&
    (!app || (!rankings.error && !match.error));
  const name = person.profile.name ?? copy.unknown;
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 border-b pb-4">
        <Link
          href="/dashboard/candidates"
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          {copy.backShort}
        </Link>
        <span aria-hidden className="h-4 w-px bg-border" />
        <p className="min-w-0 truncate text-sm">
          <span className="font-semibold uppercase">{name}</span>
          {app && (
            <span className="text-muted-foreground">
              {" "}
              · {app.opening_title}
            </span>
          )}
        </p>
      </div>
      {applicationsError && (
        <ErrorNotice error={applicationsError} retry={retryApplications} />
      )}
      <Card className="py-0">
        <CardContent className="space-y-7 p-6">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="flex min-w-0 flex-1 items-start gap-4">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border bg-muted text-base font-semibold">
                {initials(person.profile.name)}
              </div>
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="break-words text-2xl font-bold uppercase tracking-tight">
                    {name}
                  </h1>
                  {app && (
                    <span className="rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                      {stageName(app.stage)}
                    </span>
                  )}
                  {linked && (
                    <a
                      href={linked}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={copy.linkedin}
                      title={copy.linkedin}
                      className="flex size-6 items-center justify-center rounded-md bg-primary text-[11px] font-bold lowercase text-primary-foreground"
                    >
                      in
                    </a>
                  )}
                  {activity.data?.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border bg-muted px-2 py-0.5 text-[10px] font-medium"
                    >
                      {tag}
                    </span>
                  ))}
                  <button
                    onClick={() => setTab("activity")}
                    className="flex items-center gap-1 rounded-full border border-dashed px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground hover:text-foreground"
                  >
                    <Plus className="size-3" />
                    {copy.tag}
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  {person.profile.email && (
                    <span className="break-all text-muted-foreground">
                      {person.profile.email}
                    </span>
                  )}
                  {person.profile.email && applications.length > 0 && (
                    <span aria-hidden className="text-muted-foreground">
                      •
                    </span>
                  )}
                  {applications.length ? (
                    <label className="relative flex items-center gap-1 font-semibold">
                      <span className="sr-only">{copy.job}</span>
                      <select
                        value={app?.id ?? ""}
                        onChange={(e) => select(e.target.value)}
                        className="cursor-pointer appearance-none bg-transparent pr-5 font-semibold outline-none focus-visible:underline"
                      >
                        {applications.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.opening_title}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-0 size-3.5" />
                    </label>
                  ) : (
                    <span className="text-muted-foreground">{copy.noJob}</span>
                  )}
                </div>
                {applications.length === 100 && (
                  <Hint>{copy.moreApplications}</Hint>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {app &&
                action.canWrite &&
                transitions[app.stage].includes("rejected") && (
                  <Button variant="outline" onClick={() => setMove("rejected")}>
                    {copy.reject}
                  </Button>
                )}
              {app &&
                action.canWrite &&
                transitions[app.stage].includes("interview") && (
                  <Button
                    title={copy.advanceHint}
                    onClick={() => setMove("interview")}
                  >
                    <Video />
                    {copy.advance}
                  </Button>
                )}
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={copy.moreActions}
                    />
                  }
                >
                  <Ellipsis />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {app &&
                    action.canWrite &&
                    transitions[app.stage].length > 0 && (
                      <>
                        <DropdownMenuItem onClick={() => setMove("")}>
                          {copy.move}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                      </>
                    )}
                  <DropdownMenuItem onClick={() => setTab("report")}>
                    <Download />
                    {copy.report}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setTab("details")}>
                    <Users />
                    {copy.details}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
          <Stepper completed={completed} />
        </CardContent>
      </Card>
      {[context.error, rankings.error, match.error, activity.error]
        .filter(Boolean)
        .map((error, index) => (
          <ErrorNotice key={index} error={error as Error} />
        ))}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={copy.resumeScore}
          value={resumeScore !== null ? String(resumeScore) : "—"}
          unit={resumeScore !== null ? "/100" : undefined}
          detail={
            rankedScore !== null
              ? copy.ranked
              : matchScore !== null
                ? copy.checklistMatch
                : latest?.mode === "fake"
                  ? copy.fakeRank
                  : copy.notRanked
          }
          icon={Sparkles}
          onClick={() => setTab("insights")}
        />
        <StatCard
          label={copy.phone}
          value={latestScreening ? copy.emailScreening : "—"}
          detail={
            latestScreening
              ? (dashboardStatus[latestScreening.status] ??
                latestScreening.status)
              : undefined
          }
          pill={latestScreening ? undefined : copy.notAvailable}
          icon={Phone}
          onClick={() => setTab("phone")}
        />
        <StatCard
          label={copy.interview}
          value={completedInterviews ? String(completedInterviews) : "–"}
          pill={
            interviews.length
              ? `${interviews.length} ${copy.interviewRecords}`
              : copy.notTaken
          }
          icon={Video}
          onClick={() => setTab("assessment")}
        />
        <StatCard
          label={copy.applications}
          value={String(context.data?.application_count ?? applications.length)}
          unit={
            (context.data?.application_count ?? applications.length) === 1
              ? copy.job_one
              : copy.job_other
          }
          pill={`${context.data?.active_application_count ?? applications.filter((a) => !["rejected", "withdrawn", "hired"].includes(a.stage)).length} ${copy.inPipeline}`}
          icon={Users}
          onClick={() => setTab("details")}
        />
      </div>
      <Tabs
        value={tab}
        onValueChange={(value) => setTab(value as Tab)}
        className="min-w-0 gap-6"
      >
        <div className="min-w-0 overflow-x-auto rounded-xl border bg-card p-1.5">
          <TabsList className="h-auto w-max min-w-full justify-start gap-1 rounded-none bg-transparent p-0 group-data-horizontal/tabs:h-auto">
            {tabs.map((value) => (
              <TabsTrigger
                key={value}
                value={value}
                className="h-auto flex-none rounded-lg px-3.5 py-1.5 text-sm text-muted-foreground after:hidden data-active:bg-primary data-active:text-primary-foreground data-active:shadow-none dark:data-active:bg-primary dark:data-active:text-primary-foreground"
              >
                {copy[value]}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="overview">
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <div className="flex min-w-0 flex-col gap-5">
              <EvaluationSummary
                text={summary ?? copy.summaryEmpty}
                recommendation={recommendation}
                openAssessment={() => setTab("assessment")}
                notes={
                  <>
                    {profileMode === "fake" && <Hint>{copy.test}</Hint>}
                    {result?.provisional && <Hint>{copy.partial}</Hint>}
                  </>
                }
              />
              <div className="grid items-start gap-4 md:grid-cols-2">
                <EvidenceList
                  title={copy.strengths}
                  items={strengths}
                  empty={copy.noStrengths}
                  tone="strength"
                />
                <EvidenceList
                  title={copy.gaps}
                  items={gaps}
                  empty={copy.noGaps}
                  tone="gap"
                />
              </div>
              {result && <Hint>{copy.evidenceGrouping}</Hint>}
              <Sections ranking={ranking} />
            </div>
            <ResumePreview key={upload} uploadId={upload} />
          </div>
        </TabsContent>
        <TabsContent value="insights">
          {app ? (
            <ApplicationRankings applicationId={app.id} />
          ) : (
            <Hint>{copy.chooseApp}</Hint>
          )}
        </TabsContent>
        <TabsContent value="phone">
          <Panel title={copy.phone}>
            <Hint>{copy.phoneUnavailable}</Hint>
            {!context.data?.screenings.length && (
              <Hint>{copy.noScreening}</Hint>
            )}
            {context.data?.screenings.map((row) => (
              <article key={row.id} className="space-y-2 rounded-xl border p-4">
                <StatusBadge value={row.status} />
                <p className="text-sm">{row.reason}</p>
                <Hint>{displayTime(row.created_at)}</Hint>
              </article>
            ))}
            {context.data?.screenings_has_more && <Hint>{copy.more}</Hint>}
            <Button
              nativeButton={false}
              variant="outline"
              className="self-start"
              render={<Link href="/dashboard/screening-calls" />}
            >
              {copy.manageScreening}
            </Button>
          </Panel>
        </TabsContent>
        <TabsContent value="questions">
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Panel title={copy.jobQuestions}>
              {context.data?.questions.length ? (
                <ol className="list-decimal space-y-3 pl-5 text-sm">
                  {context.data.questions.map((question, index) => (
                    <li key={index}>{question}</li>
                  ))}
                </ol>
              ) : (
                <Hint>{copy.noQuestions}</Hint>
              )}
              <Button
                nativeButton={false}
                variant="outline"
                className="self-start"
                render={<Link href="/dashboard/question-studio" />}
              >
                {copy.questionStudio}
              </Button>
            </Panel>
            <Panel title={copy.bookedQuestions}>
              {!interviews.some((i) => i.questions.length) && (
                <Hint>{copy.noQuestions}</Hint>
              )}
              {interviews
                .filter((i) => i.questions.length)
                .map((i) => (
                  <section key={i.id}>
                    <Hint>
                      {displayTime(i.starts_at)} · {i.status}
                    </Hint>
                    <ol className="mt-3 list-decimal space-y-3 pl-5 text-sm">
                      {i.questions.map((q, n) => (
                        <li key={n}>{q}</li>
                      ))}
                    </ol>
                  </section>
                ))}
            </Panel>
          </div>
        </TabsContent>
        <TabsContent value="video">
          <Panel title={copy.video}>
            <Hint>{copy.videoUnavailable}</Hint>
            {!interviews.some((i) => i.mode === "video") && (
              <Hint>{copy.noVideo}</Hint>
            )}
            {interviews
              .filter((i) => i.mode === "video")
              .map((i) => (
                <article key={i.id} className="rounded-xl border p-4">
                  <StatusBadge value={i.status} />
                  <p className="my-3 text-sm">{displayTime(i.starts_at)}</p>
                  {cleanURL(i.location) ? (
                    <a
                      className="text-sm underline"
                      href={cleanURL(i.location)!}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {i.location}
                    </a>
                  ) : (
                    <Hint>{i.location}</Hint>
                  )}
                </article>
              ))}
            <Button
              nativeButton={false}
              variant="outline"
              className="self-start"
              render={<Link href="/dashboard/interviews" />}
            >
              {copy.manageInterviews}
            </Button>
          </Panel>
        </TabsContent>
        <TabsContent value="assessment">
          <div className="flex flex-col gap-5">
            <InterviewAssessments interviews={interviews} />
            {context.data?.interviews_has_more && <Hint>{copy.more}</Hint>}
            <Button
              nativeButton={false}
              variant="outline"
              className="self-start"
              render={<Link href="/dashboard/interviews" />}
            >
              {copy.manageInterviews}
            </Button>
            {app?.upload_id ? (
              <CurrentMatch key={app.upload_id} uploadId={app.upload_id} />
            ) : (
              <Hint>{copy.chooseApp}</Hint>
            )}
          </div>
        </TabsContent>
        <TabsContent value="activity">
          <CandidateActivity id={person.id} />
        </TabsContent>
        <TabsContent value="details">
          <div className="flex flex-col gap-5">
            <Profile person={person} />
            <CandidateApplications id={person.id} />
            <History id={person.id} />
          </div>
        </TabsContent>
        <TabsContent value="report">
          <Panel title={copy.report}>
            <Hint>{copy.reportHint}</Hint>
            <ul className="list-disc space-y-2 pl-5 text-sm">
              {[
                copy.details,
                copy.sections,
                copy.scorecards,
                copy.activity,
              ].map((label) => (
                <li key={label}>{label}</li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-3">
              <Button
                disabled={!reportReady}
                onClick={() => downloadReport(reportData, "html")}
              >
                <Download />
                {copy.downloadReport}
              </Button>
              <Button
                variant="outline"
                disabled={!reportReady}
                onClick={() => downloadReport(reportData, "json")}
              >
                {copy.downloadData}
              </Button>
            </div>
            {!reportReady && <Hint>{copy.loading}</Hint>}
          </Panel>
        </TabsContent>
      </Tabs>
      {move !== null && app && (
        <StageMove
          app={app}
          initialStage={move}
          onClose={() => setMove(null)}
        />
      )}
    </>
  );
}
