"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PageIntro, ErrorNotice, useResource } from "@/features/dashboard/ui";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { TableCardSkeleton } from "@/components/loading-skeletons";

type Analytics = {
  application_total: number;
  stages: { stage: string; count: number }[];
  openings: { id: string; title: string; applications: number }[];
  daily_uploads: { day: string; count: number }[];
  public_sources: { source: string; count: number }[];
  interviews: { status: string; count: number }[];
};
function Distribution({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; count: number }[];
}) {
  const { t } = useTranslation("analytics");
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {!rows.length && (
          <p className="text-sm text-muted-foreground">{t("empty")}</p>
        )}
        {rows.map((r, i) => (
          <div key={`${r.label}:${i}`}>
            <div className="mb-2 flex items-center justify-between gap-3 text-sm">
              <span>{r.label}</span>
              <span className="font-medium tabular-nums">{r.count}</span>
            </div>
            <div className="h-2 rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary/70"
                style={{ width: `${(r.count / max) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function HiringAnalytics() {
  const { t } = useTranslation("analytics");
  const [days, setDays] = useState(30);
  const query = useResource<Analytics>(`/hiring-analytics?days=${days}`);
  const data = query.data;
  const groups = data
    ? [
        {
          title: t("stage"),
          rows: data.stages.map((r) => ({
            label: r.stage.replaceAll("_", " "),
            count: r.count,
          })),
        },
        {
          title: t("openings"),
          rows: data.openings.map((r) => ({
            label: r.title,
            count: r.applications,
          })),
        },
        {
          title: t("uploads"),
          rows: data.daily_uploads.map((r) => ({
            label: r.day,
            count: r.count,
          })),
        },
        {
          title: t("sources"),
          rows: data.public_sources.map((r) => ({
            label: r.source,
            count: r.count,
          })),
        },
        {
          title: t("interviews"),
          rows: data.interviews.map((r) => ({
            label: r.status.replaceAll("_", " "),
            count: r.count,
          })),
        },
      ]
    : [];
  function exportCsv() {
    const cell = (value: string | number) =>
      `"${String(value)
        .replace(/^[\s]*[=+@-]/, (match) => `'${match}`)
        .replaceAll('"', '""')}"`;
    const rows: (string | number)[][] = [
      ["Section", "Label", "Count"],
      ...groups.flatMap((g) => g.rows.map((r) => [g.title, r.label, r.count])),
    ];
    const url = URL.createObjectURL(
      new Blob(
        ["\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n")],
        { type: "text/csv;charset=utf-8" },
      ),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `hiring-analytics-${days}-days.csv`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className="flex flex-col gap-6">
      <PageIntro
        title={t("title")}
        description={t("description")}
        actions={
          <Button variant="outline" disabled={!data} onClick={exportCsv}>
            {t("export")}
          </Button>
        }
      />
      <div className="max-w-xs">
        <NativeSelect
          aria-label={t("period")}
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
        >
          {[7, 30, 90, 365].map((n) => (
            <NativeSelectOption key={n} value={n}>
              {t("days", { count: n })}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <p className="text-sm text-muted-foreground">{t("scope")}</p>
      {query.error && <ErrorNotice error={query.error} />}
      {query.isPending ? (
        <TableCardSkeleton />
      ) : (
        data && (
          <>
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">
                  {t("applications")}
                </p>
                <p className="mt-2 text-4xl font-semibold">
                  {data.application_total}
                </p>
              </CardContent>
            </Card>
            <div className="grid items-start gap-5 lg:grid-cols-2">
              {groups.map((g) => (
                <Distribution key={g.title} {...g} />
              ))}
            </div>
          </>
        )
      )}
    </div>
  );
}
