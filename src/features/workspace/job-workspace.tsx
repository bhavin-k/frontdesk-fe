"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowUpDown,
  BriefcaseBusiness,
  MapPin,
  MoreHorizontal,
  Search,
  SlidersHorizontal,
  Columns3,
  Upload,
  List,
  LayoutGrid,
  Star,
  Pencil,
  Lock,
  Globe,
  AlertCircle,
  CheckCircle2,
  FileText,
  Copy,
  Sparkles,
  Users,
  Trash2,
  ChevronDown,
} from "lucide-react";
import copy from "../../../public/locales/en/job-workspace.json";
import workspaceCopy from "../../../public/locales/en/workspace.json";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { TableCardSkeleton } from "@/components/loading-skeletons";
import { ErrorNotice, StatusBadge, useResource } from "@/features/dashboard/ui";
import { useBusiness } from "@/features/dashboard/business-context";
import { OpeningOverview } from "@/features/dashboard/openings";
import {
  OpeningActions,
  OpeningStatusHint,
} from "@/features/dashboard/opening-management";
import { OpeningForm } from "@/features/recruitment/opening-form";
import { CVUpload } from "@/features/recruitment/cv-upload";
import type { Opening, Page } from "@/features/recruitment/types";
import { displayTime } from "@/features/recruitment/api";
import { useWorkspaceAction } from "./hooks";
import { useDraft } from "./authoring";
import { ApplicationRankings } from "./ranking";
import { StageMove } from "./pipeline";
import {
  stages,
  transitions,
  type HiringApplication,
  type Pool,
} from "./types";

type Row = HiringApplication & {
  email: string | null;
  ranking_state: string | null;
  ranking_mode: string | null;
  alert: boolean;
  review_reason: string | null;
  source: string;
  experience: number | null;
  location: string | null;
  skills: string[];
};
type Rows = Page<Row> & { total: number };
type Filter = {
  q: string;
  stage: string;
  source: string;
  location: string;
  min_score: string;
  min_experience: string;
  alerts: boolean;
  sort: string;
  direction: string;
};
const defaults: Filter = {
  q: "",
  stage: "",
  source: "",
  location: "",
  min_score: "",
  min_experience: "",
  alerts: false,
  sort: "score",
  direction: "desc",
};
const columns = [
  "score",
  "alerts",
  "stage",
  "source",
  "applied",
  "experience",
  "location",
  "skills",
] as const;
type Column = (typeof columns)[number];
const stageName = (stage: string) =>
  (workspaceCopy.stages as Record<string, string>)[stage] ?? stage;
const sourceName = (source: string) =>
  (copy.sources as Record<string, string>)[source] ?? source;
const profilePath = (row: Row, tab = "overview") =>
  `/dashboard/candidates/${row.candidate_id}?${new URLSearchParams({ application: row.id, tab })}`;

function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent className="max-h-[88dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
function Hint({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

export function JobWorkspace({ id }: { id: string }) {
  const opening = useResource<Opening>(`/openings/${id}`, { poll: 30000 });
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Link
        href="/dashboard/openings?view=existing"
        className="flex w-fit items-center gap-2 text-sm text-muted-foreground"
      >
        <ArrowLeft className="size-4" />
        {copy.back}
      </Link>
      {opening.error && <ErrorNotice error={opening.error} />}{" "}
      {opening.isPending ? (
        <TableCardSkeleton />
      ) : (
        opening.data && <JobBody key={id} opening={opening.data} />
      )}
    </div>
  );
}

function JobBody({ opening }: { opening: Opening }) {
  const { base } = useBusiness();
  const query = useQueryClient();
  const action = useWorkspaceAction();
  const [tab, setTab] = useState("candidates");
  const [modal, setModal] = useState<"edit" | "upload" | null>(null);
  const [notice, setNotice] = useState("");
  const publication = useResource<{ enabled: boolean; id: string | null }>(
    `/openings/${opening.id}/publication`,
  );
  const money = (value: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(value);
  return (
    <>
      <Card className="py-0">
        <CardContent className="space-y-3 p-5 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge value={opening.status} />
              <Button
                size="sm"
                variant="outline"
                onClick={() => setTab("overview")}
                title={copy.publicationHint}
              >
                {publication.data?.enabled ? <Globe /> : <Lock />}
                {publication.isPending
                  ? "…"
                  : publication.data?.enabled
                    ? copy.public
                    : copy.private}
                <ChevronDown />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={!action.canWrite || action.busy}
                onClick={() =>
                  void action.run(
                    `/openings/${opening.id}/presentation`,
                    "PATCH",
                    {
                      featured: !opening.details.featured,
                      expected_revision: opening.revision,
                    },
                  )
                }
              >
                <Star
                  className={opening.details.featured ? "fill-current" : ""}
                />
                {opening.details.featured ? copy.featured : copy.feature}
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {action.canWrite && opening.status !== "closed" && (
                <Popover>
                  <PopoverTrigger render={<Button size="sm" />}>
                    {copy.status}
                    <ChevronDown />
                  </PopoverTrigger>
                  <PopoverContent>
                    <OpeningActions opening={opening} />
                  </PopoverContent>
                </Popover>
              )}
              {action.canWrite && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={opening.status === "closed"}
                  onClick={() => setModal("edit")}
                >
                  <Pencil />
                  {copy.edit}
                </Button>
              )}
            </div>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {opening.title}
          </h1>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
            {opening.details.department && (
              <span className="flex items-center gap-2">
                <BriefcaseBusiness className="size-4" />
                {opening.details.department}
              </span>
            )}
            {opening.details.location && (
              <span className="flex items-center gap-2">
                <MapPin className="size-4" />
                {opening.details.location}
              </span>
            )}
            {opening.details.employment_type && (
              <span>{opening.details.employment_type}</span>
            )}
            {(opening.details.salary_min != null ||
              opening.details.salary_max != null) && (
              <span title={copy.salary} className="font-medium text-foreground">
                {opening.details.salary_min != null
                  ? money(opening.details.salary_min)
                  : "—"}{" "}
                –{" "}
                {opening.details.salary_max != null
                  ? money(opening.details.salary_max)
                  : "—"}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {opening.created_at &&
              `${copy.created} ${displayTime(opening.created_at)} · `}
            {copy.code}: {opening.id.slice(0, 8).toUpperCase()}
            {opening.details.headcount &&
              ` · ${opening.details.headcount} ${opening.details.headcount === 1 ? "opening" : copy.headcount}`}
          </p>
          {action.error && <ErrorNotice error={action.error} />}{" "}
          {publication.error && <ErrorNotice error={publication.error} />}
        </CardContent>
      </Card>
      <OpeningStatusHint opening={opening} />
      {notice && (
        <p role="status" className="text-sm">
          {notice}
        </p>
      )}
      <Tabs
        value={tab}
        onValueChange={(value) => setTab(String(value))}
        className="gap-6 min-w-0"
      >
        <TabsList className="w-fit">
          <TabsTrigger value="candidates">
            <Users className="size-4" />
            {copy.candidates}
          </TabsTrigger>
          <TabsTrigger value="overview">
            <LayoutGrid className="size-4" />
            {copy.overview}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="candidates">
          <JobCandidates
            opening={opening}
            onUpload={() => setModal("upload")}
          />
        </TabsContent>
        <TabsContent value="overview">
          <OpeningOverview id={opening.id} />
        </TabsContent>
      </Tabs>
      {modal && (
        <Modal title={copy[modal]} close={() => setModal(null)}>
          {modal === "edit" && base ? (
            <OpeningForm
              base={base}
              initial={opening}
              onCreated={() => {
                setModal(null);
                void query.invalidateQueries({ queryKey: ["recruitment"] });
              }}
            />
          ) : (
            base && (
              <CVUpload
                base={base}
                openingId={opening.id}
                onUploaded={() => {
                  setNotice(copy.uploadDone);
                  void query.invalidateQueries({ queryKey: ["recruitment"] });
                }}
              />
            )
          )}
        </Modal>
      )}
    </>
  );
}

function Filters({
  value,
  onApply,
}: {
  value: Filter;
  onApply: (filter: Filter) => void;
}) {
  const [draft, setDraft] = useState(value);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onApply(draft);
      }}
      className="space-y-4"
    >
      <label className="block space-y-2 text-sm">
        {copy.source}
        <NativeSelect
          aria-label={copy.source}
          value={draft.source}
          onChange={(e) => setDraft({ ...draft, source: e.target.value })}
        >
          <NativeSelectOption value="">{copy.allSources}</NativeSelectOption>
          {Object.entries(copy.sources).map(([key, label]) => (
            <NativeSelectOption key={key} value={key}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      <label className="block space-y-2 text-sm">
        {copy.location}
        <Input
          value={draft.location}
          maxLength={200}
          onChange={(e) => setDraft({ ...draft, location: e.target.value })}
        />
      </label>
      {(["min_score", "min_experience"] as const).map((key) => (
        <label key={key} className="block space-y-2 text-sm">
          {key === "min_score" ? copy.minimumScore : copy.minimumExperience}
          <Input
            type="number"
            min={0}
            max={key === "min_score" ? 100 : 80}
            step="any"
            value={draft[key]}
            onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
          />
        </label>
      ))}
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={draft.alerts}
          onChange={(e) => setDraft({ ...draft, alerts: e.target.checked })}
        />
        {copy.alertsOnly}
      </label>
      <Button type="submit" className="w-full">
        {copy.apply}
      </Button>
    </form>
  );
}

function Questions({ row, opening }: { row: Row; opening: Opening }) {
  const draft = useDraft<{
    questions: string[];
    evaluation_guidance: string[];
  }>("interview-questions");
  const [difficulty, setDifficulty] = useState("intermediate");
  const [notice, setNotice] = useState("");
  return (
    <div className="space-y-4">
      <Hint>{copy.questionHint}</Hint>
      <label className="block space-y-2 text-sm">
        {copy.difficulty}
        <NativeSelect
          aria-label={copy.difficulty}
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
        >
          {(["junior", "intermediate", "senior"] as const).map((value) => (
            <NativeSelectOption key={value} value={value}>
              {copy[value]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      <Button
        disabled={draft.busy}
        loading={draft.busy}
        onClick={() =>
          void draft.generate({
            difficulty,
            context:
              `Job: ${opening.title}\n${opening.job_description}\nRecorded candidate skills: ${row.skills.join(", ")}`.slice(
                0,
                12000,
              ),
          })
        }
      >
        <Sparkles />
        {copy.generate}
      </Button>
      {draft.error && <ErrorNotice error={draft.error} />}{" "}
      {draft.result && (
        <>
          <h3 className="font-semibold">{copy.draft}</h3>
          {draft.result.mode === "fake" && <Hint>{copy.fakeDraft}</Hint>}
          <ol className="list-decimal space-y-3 pl-5 text-sm">
            {draft.result.draft.questions.map((q, index) => (
              <li key={index}>{q}</li>
            ))}
          </ol>
          <Button
            variant="outline"
            onClick={() => {
              void navigator.clipboard
                .writeText(draft.result!.draft.questions.join("\n"))
                .then(() => setNotice(copy.copied))
                .catch(() => setNotice(copy.copyFailed));
            }}
          >
            {copy.copyQuestions}
          </Button>
        </>
      )}
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}

function PoolPicker({ rows, done }: { rows: Row[]; done: () => void }) {
  const pools = useResource<Page<Pool>>("/talent-pools?limit=100");
  const action = useWorkspaceAction();
  const [pool, setPool] = useState("");
  const [count, setCount] = useState(0);
  const [running, setRunning] = useState(false);
  async function add() {
    setRunning(true);
    setCount(0);
    let added = 0;
    for (const row of rows) {
      if (
        !(await action.run(`/talent-pools/${pool}/members`, "POST", {
          candidate_id: row.candidate_id,
        }))
      ) {
        setRunning(false);
        return;
      }
      setCount(++added);
    }
    setRunning(false);
    done();
  }
  return (
    <div className="space-y-4">
      {pools.error && <ErrorNotice error={pools.error} />}
      <label className="block space-y-2 text-sm">
        {copy.poolSelect}
        <NativeSelect
          aria-label={copy.poolSelect}
          value={pool}
          onChange={(e) => setPool(e.target.value)}
          disabled={running}
        >
          <NativeSelectOption value="">{copy.poolSelect}</NativeSelectOption>
          {pools.data?.items
            .filter((p) => !p.archived)
            .map((p) => (
              <NativeSelectOption key={p.id} value={p.id}>
                {p.name}
              </NativeSelectOption>
            ))}
        </NativeSelect>
      </label>
      {!pools.isPending && !pools.data?.items.some((p) => !p.archived) && (
        <Link className="text-sm underline" href="/dashboard/talent-pools">
          {copy.poolEmpty}
        </Link>
      )}
      <Button
        disabled={!pool || running}
        loading={running}
        onClick={() => void add()}
      >
        {copy.add}
      </Button>
      {count > 0 && (
        <p role="status">
          {count}/{rows.length}
        </p>
      )}
      {action.error && <ErrorNotice error={action.error} />}
    </div>
  );
}

function exportRows(rows: Row[]) {
  const quote = (value: unknown) =>
    `"${String(value ?? "")
      .replace(/^[=+@\-\t\r]/, "'$&")
      .replaceAll('"', '""')}"`;
  const csv = [
    [
      copy.name,
      "Email",
      copy.stage,
      copy.score,
      copy.source,
      copy.applied,
      copy.experience,
      copy.location,
      copy.skills,
    ],
    ...rows.map((row) => [
      row.candidate_name,
      row.email,
      stageName(row.stage),
      row.score,
      sourceName(row.source),
      row.created_at,
      row.experience,
      row.location,
      row.skills.join(", "),
    ]),
  ]
    .map((values) => values.map(quote).join(","))
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "job-candidates.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function JobCandidates({
  opening,
  onUpload,
}: {
  opening: Opening;
  onUpload: () => void;
}) {
  const { base } = useBusiness();
  const action = useWorkspaceAction();
  const [filter, setFilter] = useState(defaults);
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [view, setView] = useState("list");
  const [visible, setVisible] = useState<Column[]>([...columns]);
  const [selected, setSelected] = useState<string[]>([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [modal, setModal] = useState<{
    kind: "evaluate" | "generate" | "pool";
    rows: Row[];
  } | null>(null);
  const [reject, setReject] = useState<Row | null>(null);
  const params = new URLSearchParams({
    limit: "20",
    offset: String(offset),
    sort: filter.sort,
    direction: filter.direction,
  });
  for (const [key, value] of Object.entries(filter))
    if (value && !["sort", "direction"].includes(key))
      params.set(key, String(value));
  const rows = useResource<Rows>(
    `/openings/${opening.id}/candidates?${params}`,
    { poll: 30000 },
  );
  const items = rows.data?.items ?? [];
  const chosen = items.filter((r) => selected.includes(r.id));
  function apply(next: Filter) {
    setFilter(next);
    setOffset(0);
    setSelected([]);
    setFilterOpen(false);
  }
  function sort(key: string) {
    apply({
      ...filter,
      sort: key,
      direction:
        filter.sort === key && filter.direction === "desc" ? "asc" : "desc",
    });
  }
  function toggle(id: string) {
    setSelected((ids) =>
      ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id],
    );
  }
  const name = (row: Row) => (
    <Link className="flex min-w-0 items-center gap-3" href={profilePath(row)}>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
        {(row.candidate_name ?? "?")
          .split(/\s+/)
          .slice(0, 2)
          .map((v) => v[0])
          .join("")}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold hover:underline">
          {row.candidate_name ?? copy.unknown}
        </span>
        <span className="block max-w-64 truncate text-xs text-muted-foreground">
          {row.email}
        </span>
      </span>
    </Link>
  );
  function menu(row: Row) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`${copy.actions}: ${row.candidate_name ?? copy.unknown}`}
            />
          }
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem render={<Link href={profilePath(row)} />}>
            <Users />
            {copy.viewProfile}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!row.upload_id}
            render={
              <a
                href={
                  row.upload_id
                    ? `/api/recruitment${base}/cv-uploads/${row.upload_id}/file`
                    : undefined
                }
                target="_blank"
                rel="noopener noreferrer"
                aria-label={copy.viewResume}
              />
            }
          >
            <FileText />
            {copy.viewResume}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => setModal({ kind: "evaluate", rows: [row] })}
          >
            <Sparkles />
            {copy.evaluate}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={
              !action.canWrite ||
              !["shortlisted", "screening", "interview"].includes(row.stage)
            }
            title={copy.generateHint}
            onClick={() => setModal({ kind: "generate", rows: [row] })}
          >
            <Sparkles />
            {copy.generate}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            disabled={!row.email}
            onClick={() => {
              void navigator.clipboard
                .writeText(row.email!)
                .then(() => setNotice(copy.copied))
                .catch(() => setNotice(`${copy.copyFailed} ${row.email}`));
            }}
          >
            <Copy />
            {copy.copyEmail}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!action.canWrite}
            onClick={() => setModal({ kind: "pool", rows: [row] })}
          >
            <Users />
            {copy.pool}
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            disabled={
              !action.canWrite || !transitions[row.stage].includes("rejected")
            }
            onClick={() => setReject(row)}
          >
            <Trash2 />
            {copy.reject}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }
  function cell(row: Row, column: Column) {
    switch (column) {
      case "score":
        return (
          <Badge variant="neutral" title={copy.scoreHint}>
            {row.score == null
              ? row.ranking_mode === "fake"
                ? copy.test
                : copy.unscored
              : `${row.score}/100`}
          </Badge>
        );
      case "alerts":
        return row.alert ? (
          <AlertCircle
            className="size-4 text-destructive"
            aria-label={row.review_reason ?? copy.alert}
          />
        ) : (
          <CheckCircle2
            className="size-4 text-muted-foreground"
            aria-label={copy.clearAlert}
          />
        );
      case "stage":
        return <Badge variant="neutral">{stageName(row.stage)}</Badge>;
      case "source":
        return <Badge variant="neutral">{sourceName(row.source)}</Badge>;
      case "applied":
        return (
          <span className="whitespace-nowrap text-xs text-muted-foreground">
            {displayTime(row.created_at)}
          </span>
        );
      case "experience":
        return row.experience == null ? "—" : `${row.experience} ${copy.years}`;
      case "location":
        return (
          <span className="block max-w-40 whitespace-normal text-xs">
            {row.location ?? "—"}
          </span>
        );
      case "skills":
        return (
          <div className="flex max-w-52 flex-wrap gap-1">
            {row.skills.slice(0, 2).map((skill) => (
              <Badge
                key={skill}
                variant="neutral"
                className="max-w-24 truncate text-[10px]"
              >
                {skill}
              </Badge>
            ))}
            {row.skills.length > 2 && (
              <Popover>
                <PopoverTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-5 px-1 text-[10px]"
                      aria-label={copy.moreSkills}
                    />
                  }
                >
                  +{row.skills.length - 2}
                </PopoverTrigger>
                <PopoverContent>
                  <div className="flex max-h-60 flex-wrap gap-1 overflow-auto">
                    {row.skills.map((skill) => (
                      <Badge key={skill} variant="neutral">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>
            )}
          </div>
        );
    }
  }
  function card(row: Row) {
    return (
      <Card key={row.id} className="min-w-0 py-4">
        <CardContent className="space-y-4 px-4">
          <div className="flex items-start justify-between gap-2">
            {name(row)}
            {menu(row)}
          </div>
          <div className="flex flex-wrap gap-2">
            {cell(row, "stage")}
            {cell(row, "score")}
          </div>
          <div className="text-xs text-muted-foreground">
            {row.experience ?? "—"} {copy.years} ·{" "}
            {row.location ?? copy.notProvided}
          </div>
          {cell(row, "skills")}
        </CardContent>
      </Card>
    );
  }
  return (
    <div className="min-w-0 space-y-3">
      <div className="overflow-hidden rounded-2xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
          <div className="flex flex-wrap items-center gap-2">
            <form
              className="relative"
              onSubmit={(e) => {
                e.preventDefault();
                apply({ ...filter, q: search });
              }}
            >
              <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
              <Input
                value={search}
                maxLength={200}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (!e.target.value) apply({ ...filter, q: "" });
                }}
                onBlur={() => {
                  if (search !== filter.q) apply({ ...filter, q: search });
                }}
                placeholder={copy.search}
                aria-label={copy.search}
                className="w-64 max-w-full pl-9"
              />
            </form>
            <NativeSelect
              aria-label={copy.stage}
              value={filter.stage}
              onChange={(e) => apply({ ...filter, stage: e.target.value })}
            >
              <NativeSelectOption value="">{copy.allStages}</NativeSelectOption>
              {stages.map((stage) => (
                <NativeSelectOption key={stage} value={stage}>
                  {stageName(stage)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <Popover open={filterOpen} onOpenChange={setFilterOpen}>
              <PopoverTrigger render={<Button variant="outline" size="sm" />}>
                <SlidersHorizontal />
                {copy.filters}
              </PopoverTrigger>
              <PopoverContent>
                <Filters
                  key={JSON.stringify(filter)}
                  value={filter}
                  onApply={apply}
                />
              </PopoverContent>
            </Popover>
            <Popover>
              <PopoverTrigger render={<Button variant="outline" size="sm" />}>
                <Columns3 />
                {copy.columns}
              </PopoverTrigger>
              <PopoverContent className="w-52">
                <div className="space-y-3">
                  {columns.map((column) => (
                    <label
                      key={column}
                      className="flex items-center gap-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={visible.includes(column)}
                        onChange={(e) =>
                          setVisible((current) =>
                            e.target.checked
                              ? [...current, column]
                              : current.filter((c) => c !== column),
                          )
                        }
                      />
                      {copy[column]}
                    </label>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
            {Object.entries(filter).some(
              ([k, v]) => !["sort", "direction"].includes(k) && !!v,
            ) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch("");
                  apply(defaults);
                }}
              >
                {copy.clear}
              </Button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {action.canWrite && (
              <Button
                size="sm"
                disabled={opening.status !== "active"}
                onClick={onUpload}
              >
                <Upload />
                {copy.upload}
              </Button>
            )}
            <div className="flex rounded-xl border p-1">
              {(
                [
                  ["list", List],
                  ["grid", LayoutGrid],
                  ["board", Columns3],
                ] as const
              ).map(([key, Icon]) => (
                <Button
                  key={key}
                  size="icon-sm"
                  variant={view === key ? "secondary" : "ghost"}
                  aria-label={copy[key]}
                  aria-pressed={view === key}
                  onClick={() => setView(key)}
                >
                  <Icon />
                </Button>
              ))}
            </div>
          </div>
        </div>
        {chosen.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 border-b bg-muted/30 p-3">
            <span className="text-sm">
              {chosen.length} {copy.selected}
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => exportRows(chosen)}
            >
              {copy.export}
            </Button>
            {action.canWrite && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setModal({ kind: "pool", rows: chosen })}
              >
                {copy.pool}
              </Button>
            )}
          </div>
        )}
        {rows.error && (
          <div className="p-4">
            <ErrorNotice error={rows.error} retry={() => void rows.refetch()} />
          </div>
        )}
        {rows.isPending ? (
          <TableCardSkeleton />
        ) : !items.length ? (
          <div className="space-y-2 p-10 text-center">
            <h2 className="font-medium">{copy.noData}</h2>
            <Hint>{copy.emptyHint}</Hint>
          </div>
        ) : view === "list" ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>
                  <input
                    type="checkbox"
                    aria-label={copy.selectAll}
                    checked={items.length > 0 && chosen.length === items.length}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked ? items.map((r) => r.id) : [],
                      )
                    }
                  />
                </TableHead>
                <TableHead>
                  <button
                    className="flex items-center gap-1"
                    onClick={() => sort("name")}
                  >
                    {copy.name}
                    <ArrowUpDown className="size-3" />
                  </button>
                </TableHead>
                {columns
                  .filter((c) => visible.includes(c))
                  .map((column) => (
                    <TableHead
                      key={column}
                      aria-sort={
                        filter.sort === (column === "stage" ? "status" : column)
                          ? filter.direction === "asc"
                            ? "ascending"
                            : "descending"
                          : undefined
                      }
                    >
                      {["score", "stage", "applied", "experience"].includes(
                        column,
                      ) ? (
                        <button
                          className="flex items-center gap-1"
                          onClick={() =>
                            sort(column === "stage" ? "status" : column)
                          }
                        >
                          {copy[column]}
                          <ArrowUpDown className="size-3" />
                        </button>
                      ) : (
                        copy[column]
                      )}
                    </TableHead>
                  ))}
                <TableHead>
                  <span className="sr-only">{copy.actions}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <input
                      type="checkbox"
                      aria-label={`${copy.selected}: ${row.candidate_name ?? row.id}`}
                      checked={selected.includes(row.id)}
                      onChange={() => toggle(row.id)}
                    />
                  </TableCell>
                  <TableCell>{name(row)}</TableCell>
                  {columns
                    .filter((c) => visible.includes(c))
                    .map((column) => (
                      <TableCell key={column}>{cell(row, column)}</TableCell>
                    ))}
                  <TableCell>{menu(row)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : view === "grid" ? (
          <div className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-3">
            {items.map(card)}
          </div>
        ) : (
          <div className="flex gap-4 overflow-x-auto p-4">
            {stages.map((stage) => (
              <section key={stage} className="w-72 shrink-0 space-y-3">
                <h3 className="text-sm font-semibold">
                  {stageName(stage)} ·{" "}
                  {items.filter((r) => r.stage === stage).length}
                </h3>
                {items.filter((r) => r.stage === stage).map(card)}
              </section>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4">
          <Hint>
            {rows.data?.total ?? 0} {copy.results}
            {view !== "list" && ` · ${copy.pageOnly}`}
          </Hint>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={offset === 0 || rows.isPending}
              onClick={() => {
                setOffset(Math.max(0, offset - 20));
                setSelected([]);
              }}
            >
              {copy.previous}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={
                offset + 20 >= (rows.data?.total ?? 0) ||
                rows.isPending ||
                offset >= 10000
              }
              onClick={() => {
                setOffset(offset + 20);
                setSelected([]);
              }}
            >
              {copy.next}
            </Button>
          </div>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {copy.scoreHint} {copy.sourceHint}
      </p>
      {notice && (
        <p role="status" className="text-sm">
          {notice}
        </p>
      )}
      {modal && (
        <Modal title={copy[modal.kind]} close={() => setModal(null)}>
          {modal.kind === "evaluate" ? (
            <ApplicationRankings applicationId={modal.rows[0].id} />
          ) : modal.kind === "generate" ? (
            <Questions row={modal.rows[0]} opening={opening} />
          ) : (
            <PoolPicker
              rows={modal.rows}
              done={() => {
                setModal(null);
                setNotice(copy.poolDone);
              }}
            />
          )}
        </Modal>
      )}
      {reject && (
        <StageMove
          app={reject}
          initialStage="rejected"
          onClose={() => setReject(null)}
        />
      )}
    </div>
  );
}
