"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Plus, ArrowLeft, BriefcaseBusiness, Search } from "lucide-react";
import { OpeningForm } from "@/features/recruitment/opening-form";
import { CVUpload } from "@/features/recruitment/cv-upload";
import type { Opening, Page, Upload } from "@/features/recruitment/types";
import { useBusiness } from "./business-context";
import { cn } from "@/lib/utils";
import type { OverviewData } from "./overview";
import {
  PageIntro,
  ErrorNotice,
  EmptyState,
  StatusBadge,
  useResource,
} from "./ui";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableBody,
  TableCard,
} from "@/components/ui/table";
import { TableCardSkeleton } from "@/components/loading-skeletons";
import { OpeningActions, OpeningSetup } from "./opening-management";
import { OpeningPublication } from "@/features/careers/publication-editor";
import { RankingWeights } from "@/features/workspace/ranking";
import { SectionBlock } from "@/components/section-block";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { useOpeningDirectory } from "./opening-directory";
import { OpeningUploadRow } from "./opening-upload-row";
import type { IntakeRecord } from "@/features/recruitment/intake/types";
import { OpeningMailbox } from "./opening-mailbox";

export function OpeningsPage() {
  const { t } = useTranslation("dashboard");
  const [offset, setOffset] = useState(0);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("cvs");
  const openings = useOpeningDirectory();
  const overview = useResource<OverviewData>("/overview");
  const counts = new Map(
    overview.data?.by_opening.map((row) => [row.opening_id, row.counts]) ?? [],
  );
  const filtered = (openings.data ?? [])
    .filter(
      (item) =>
        (!status || item.status === status) &&
        `${item.title} ${item.details?.location ?? ""}`
          .toLocaleLowerCase()
          .includes(search.toLocaleLowerCase()),
    )
    .sort((a, b) =>
      sort === "title"
        ? a.title.localeCompare(b.title)
        : (counts.get(b.id)?.cvs_received ?? 0) -
          (counts.get(a.id)?.cvs_received ?? 0),
    );
  const visible = filtered.slice(offset, offset + 20);
  return (
    <div className="flex flex-col gap-6">
      <PageIntro
        title={t("openings.title")}
        description={t("openings.description")}
        actions={
          <Button
            nativeButton={false}
            render={<Link href="/dashboard/openings/new" />}
          >
            <Plus data-icon="inline-start" />
            {t("openings.create")}
          </Button>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label={t("openings.filterStatus")}
          className="inline-flex w-fit flex-wrap gap-1 rounded-xl bg-muted p-1"
        >
          {["", "active", "paused", "closed"].map((value) => (
            <button
              key={value || "all"}
              type="button"
              aria-pressed={status === value}
              onClick={() => {
                setStatus(value);
                setOffset(0);
              }}
              className={cn(
                "h-9 rounded-[9px] px-4 text-sm transition-colors",
                status === value
                  ? "bg-card font-semibold text-foreground shadow-sm"
                  : "font-medium text-muted-foreground hover:text-foreground",
              )}
            >
              {value ? t(`status.${value}`) : t("openings.allStatuses")}{" "}
              <span className="ml-1 tabular-nums">
                {openings.data?.filter(
                  (item) => !value || item.status === value,
                ).length ?? ""}
              </span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
            <Input
              className="w-64 pl-9"
              aria-label={t("design.searchOpenings")}
              placeholder={t("design.searchOpenings")}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setOffset(0);
              }}
            />
          </div>
          <NativeSelect
            aria-label={t("design.sort")}
            value={sort}
            onChange={(event) => {
              setSort(event.target.value);
              setOffset(0);
            }}
          >
            <NativeSelectOption value="cvs">
              {t("design.mostCVs")}
            </NativeSelectOption>
            <NativeSelectOption value="title">
              {t("design.titleSort")}
            </NativeSelectOption>
          </NativeSelect>
        </div>
      </div>
      {openings.error && (
        <ErrorNotice
          error={openings.error}
          retry={() => {
            void openings.refetch();
          }}
        />
      )}
      {openings.isPending ? (
        <TableCardSkeleton />
      ) : visible.length ? (
        <>
          <ul className="grid gap-3 xl:grid-cols-2">
            {visible.map((opening) => {
              const c = counts.get(opening.id);
              const total = c?.cvs_received ?? 0;
              const parts = [
                ["shortlisted", c?.shortlisted ?? 0, "bg-emerald-500"],
                ["needsReview", c?.needs_review ?? 0, "bg-amber-500"],
                ["rejected", c?.rejected ?? 0, "bg-muted-foreground/40"],
              ] as const;
              const meta = [
                opening.details?.department,
                opening.details?.location,
                opening.details?.employment_type,
                opening.details?.headcount
                  ? t("openings.position", { count: opening.details.headcount })
                  : null,
              ].filter(Boolean);
              return (
                <li
                  key={opening.id}
                  className="group relative flex flex-col gap-4 rounded-2xl border bg-card p-5 transition-colors hover:border-foreground/25"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        className="line-clamp-2 text-base font-semibold after:absolute after:inset-0 after:rounded-2xl"
                        href={`/dashboard/openings/${opening.id}?view=existing`}
                      >
                        {opening.title}
                      </Link>
                      {meta.length > 0 && (
                        <p className="mt-1.5 flex flex-wrap gap-x-2 gap-y-1 text-sm text-muted-foreground">
                          {meta.map((item, index) => (
                            <span key={index} className="after:ml-2 after:text-muted-foreground/40 after:content-['·'] last:after:content-['']">
                              {item}
                            </span>
                          ))}
                        </p>
                      )}
                    </div>
                    <StatusBadge value={opening.status} />
                  </div>
                  <div>
                    <div
                      className="flex h-2 overflow-hidden rounded-full bg-muted"
                      role="img"
                      aria-label={t("openings.receivedAria", { count: total })}
                    >
                      {total > 0 &&
                        parts.map(([key, value, color]) => (
                          <span key={key} className={color} style={{ width: `${(value / total) * 100}%` }} />
                        ))}
                    </div>
                    <dl className="mt-3 grid grid-cols-4 gap-2 text-sm">
                      <div>
                        <dt className="text-xs text-muted-foreground">{t("overview.received")}</dt>
                        <dd className="text-lg font-semibold tabular-nums">{total}</dd>
                      </div>
                      {parts.map(([key, value, color]) => (
                        <div key={key}>
                          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <span className={cn("size-2 rounded-full", color)} />
                            {t(`overview.${key}`)}
                          </dt>
                          <dd className="text-lg font-semibold tabular-nums">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                  <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <span className="text-xs text-muted-foreground">
                      {opening.details?.application_deadline
                        ? `${t("design.deadline")}: ${new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(opening.details.application_deadline))}`
                        : t("openings.noDeadline")}
                    </span>
                    <OpeningActions opening={opening} compact />
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {t("design.showing", {
                from: offset + 1,
                to: offset + visible.length,
                count: filtered.length,
              })}
            </p>
            <ListPagination
              offset={offset}
              count={visible.length}
              onChange={setOffset}
              hasMore={offset + visible.length < filtered.length}
            />
          </div>
        </>
      ) : search || status ? (
        <EmptyState
          title={t("design.noResults")}
          description={t("design.changeFilters")}
          action={
            <Button
              variant="outline"
              onClick={() => {
                setSearch("");
                setStatus("");
                setOffset(0);
              }}
            >
              {t("design.clearFilters")}
            </Button>
          }
        />
      ) : (
        <EmptyState
          title={t("openings.empty")}
          description={t("openings.emptyDescription")}
          icon={<BriefcaseBusiness />}
          action={
            <Button
              nativeButton={false}
              render={<Link href="/dashboard/openings/new" />}
            >
              {t("openings.create")}
            </Button>
          }
        />
      )}
    </div>
  );
}

export function NewOpeningPage() {
  const { t } = useTranslation("dashboard");
  const { base } = useBusiness();
  const router = useRouter();
  const query = useQueryClient();
  return (
    <div className="flex flex-col gap-6">
      <PageIntro
        title={t("openings.create")}
        description={t("openings.single")}
        actions={
          <Button
            nativeButton={false}
            variant="outline"
            render={<Link href="/dashboard/openings?view=existing" />}
          >
            <ArrowLeft data-icon="inline-start" />
            {t("openings.back")}
          </Button>
        }
      />
      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>{t("openings.detail")}</CardTitle>
          <CardDescription>{t("openings.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          {base && (
            <OpeningForm
              base={base}
              onCreated={(opening) => {
                void query.invalidateQueries({ queryKey: ["recruitment"] });
                router.push(`/dashboard/openings/${opening.id}?view=existing`);
              }}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function OpeningOverview({ id }: { id: string }) {
  const { t } = useTranslation(["dashboard", "recruitment"]);
  const { base } = useBusiness();
  const [offset, setOffset] = useState(0);
  const query = useQueryClient();
  const router = useRouter();
  const opening = useResource<Opening>(`/openings/${id}`, { poll: 30000 });
  const files = useResource<Page<Upload>>(
    `/cv-uploads?opening_id=${id}&limit=20&offset=${offset}`,
    { poll: true },
  );
  const [notice, setNotice] = useState("");
  const intake = useResource<Page<IntakeRecord>>("/mail-intake?limit=100", {
    poll: 30000,
  });
  const overview = useResource<OverviewData>(
    `/overview?opening_id=${encodeURIComponent(id)}`,
    { poll: 30000 },
  );
  return (
    <div className="flex flex-col gap-6">
      {opening.error && <ErrorNotice error={opening.error} />}
      {opening.isPending ? (
        <TableCardSkeleton />
      ) : (
        opening.data && (
          <>
            {overview.data && (
              <div className="grid grid-cols-2 overflow-hidden rounded-2xl border bg-card md:grid-cols-4">
                {(
                  [
                    ["cvs_received", "received"],
                    ["shortlisted", "shortlisted"],
                    ["needs_review", "needsReview"],
                    ["rejected", "rejected"],
                  ] as const
                ).map(([key, label]) => (
                  <div
                    key={key}
                    className="border-r border-border/60 px-5 py-4 last:border-r-0"
                  >
                    <p className="mb-2 text-xs text-muted-foreground">
                      {t(`dashboard:overview.${label}`)}
                    </p>
                    <p className="text-2xl font-semibold tabular-nums">
                      {overview.data!.totals[key]}
                    </p>
                  </div>
                ))}
              </div>
            )}
            <Tabs defaultValue="role" className="gap-5">
              <TabsList variant="line" className="h-auto w-full justify-start gap-1 overflow-x-auto border-b pb-0">
                <TabsTrigger value="role">{t("dashboard:openings.tabs.role")}</TabsTrigger>
                <TabsTrigger value="intake">{t("dashboard:openings.tabs.intake")}</TabsTrigger>
                <TabsTrigger value="form">{t("dashboard:openings.tabs.form")}</TabsTrigger>
                <TabsTrigger value="ranking">{t("dashboard:openings.tabs.ranking")}</TabsTrigger>
              </TabsList>
              <TabsContent value="role">
                <OpeningSetup opening={opening.data} />
              </TabsContent>
              <TabsContent value="intake" className="flex flex-col gap-5">
                <div className="grid items-start gap-5 xl:grid-cols-2">
                  {opening.data.status === "active" && (
                    <Card>
                      <CardHeader>
                        <CardTitle>{t("recruitment:upload")}</CardTitle>
                        <CardDescription>
                          {t("recruitment:uploadHint")}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        {base && (
                          <CVUpload
                            base={base}
                            openingId={id}
                            onUploaded={(upload, duplicate) => {
                              setNotice(
                                t(
                                  duplicate
                                    ? "recruitment:duplicate"
                                    : "recruitment:uploadSuccess",
                                ),
                              );
                              void query.invalidateQueries({
                                queryKey: ["recruitment"],
                              });
                              router.push(
                                `/dashboard/review/${upload.upload_id}`,
                              );
                            }}
                          />
                        )}
                      </CardContent>
                    </Card>
                  )}
                  <OpeningMailbox />
                </div>
                {notice && <p role="status">{notice}</p>}
                <SectionBlock title={t("dashboard:openings.uploads")}>
              <TableCard>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("recruitment:cvFile")}</TableHead>
                      <TableHead>{t("dashboard:candidates.name")}</TableHead>
                      <TableHead>{t("dashboard:design.source")}</TableHead>
                      <TableHead>{t("dashboard:openings.status")}</TableHead>
                      <TableHead>{t("dashboard:design.received")}</TableHead>
                      <TableHead>{t("recruitment:retention")}</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {files.data?.items.map((upload) => (
                      <OpeningUploadRow
                        key={upload.upload_id}
                        upload={upload}
                        intake={intake.data?.items.find(
                          (item) =>
                            item.upload_id === upload.upload_id ||
                            item.uploads?.some(
                              (child) => child.upload_id === upload.upload_id,
                            ),
                        )}
                      />
                    ))}
                  </TableBody>
                </Table>
              </TableCard>
              <ListPagination
                offset={offset}
                count={files.data?.items.length ?? 0}
                onChange={setOffset}
              />
            </SectionBlock>
              </TabsContent>
              <TabsContent value="form">
                <OpeningPublication openingId={id} />
              </TabsContent>
              <TabsContent value="ranking">
                <RankingWeights openingId={id} />
              </TabsContent>
            </Tabs>
          </>
        )
      )}
    </div>
  );
}

export function ListPagination({
  offset,
  count,
  onChange,
  hasMore,
}: {
  offset: number;
  count: number;
  onChange: (offset: number) => void;
  hasMore?: boolean;
}) {
  const { t } = useTranslation("dashboard");
  return (
    <div className="flex justify-end gap-2">
      <Button
        size="sm"
        variant="outline"
        disabled={offset === 0}
        onClick={() => onChange(Math.max(0, offset - 20))}
      >
        {t("table.previous")}
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={
          (hasMore === undefined ? count < 20 : !hasMore) || offset >= 10000
        }
        onClick={() => onChange(offset + 20)}
      >
        {t("table.next")}
      </Button>
    </div>
  );
}

export { JobWorkspace as OpeningDetail } from "@/features/workspace/job-workspace";
