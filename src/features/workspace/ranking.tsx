"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ErrorNotice, StatusBadge, useResource } from "@/features/dashboard/ui";
import { useBusiness } from "@/features/dashboard/business-context";
import type { Page } from "@/features/recruitment/types";
import { displayTime } from "@/features/recruitment/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { TableCardSkeleton } from "@/components/loading-skeletons";
import { useWorkspaceAction } from "./hooks";

const sections = [
  "experience",
  "core_skills",
  "preferred_skills",
  "career_consistency",
  "education",
  "stability",
  "impact_projects",
  "holistic",
] as const;
type Rubric = { version: number; weights: Record<string, number> };
export type Ranking = {
  id: string;
  state: string;
  failure_code: string | null;
  created_at: string;
  job_revision: number;
  resume_version: number;
  rubric_version: number;
  model: string;
  mode: string;
  result: {
    score: number | null;
    assessed_weight: number;
    provisional: boolean;
    sections: {
      section: string;
      rating: number | null;
      reason: string;
      configured_weight: number;
      effective_weight: number;
      contribution: number;
      evidence: { page: number; start: number; end: number; quote: string }[];
    }[];
  } | null;
};

function WeightsForm({
  openingId,
  rubric,
}: {
  openingId: string;
  rubric: Rubric;
}) {
  const { t } = useTranslation("ranking");
  const action = useWorkspaceAction();
  const [values, setValues] = useState(rubric.weights);
  const total = Object.values(values).reduce((a, b) => a + b, 0);
  const manage = action.role === "admin" || action.role === "manager";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void action.run(`/openings/${openingId}/ranking-rubric`, "POST", {
          expected_version: rubric.version,
          weights: values,
        });
      }}
    >
      <fieldset
        disabled={!manage || action.busy}
        className="flex flex-col gap-5"
      >
        <p className="text-xs text-muted-foreground">
          {rubric.version ? t("version", { version: rubric.version }) : t("defaultVersion")}
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {sections.map((section) => (
            <Field key={section}>
              <FieldLabel htmlFor={`weight-${section}`}>
                {t(section)}
              </FieldLabel>
              <Input
                id={`weight-${section}`}
                type="number"
                min={0}
                max={100}
                step={1}
                required
                value={values[section]}
                onChange={(e) =>
                  setValues({ ...values, [section]: Number(e.target.value) })
                }
              />
            </Field>
          ))}
        </div>
        <p className={total === 100 ? "text-sm" : "text-sm text-destructive"}>
          {t("total")}: {total}/100
        </p>
        <p className="text-xs text-muted-foreground">{t("policy")}</p>
        {action.error && <ErrorNotice error={action.error} />}
        {manage && (
          <Button type="submit" disabled={total !== 100} loading={action.busy}>
            {t("save")}
          </Button>
        )}
      </fieldset>
    </form>
  );
}

export function RankingWeights({ openingId }: { openingId: string }) {
  const { t } = useTranslation("ranking");
  const { base } = useBusiness();
  const rubric = useResource<Rubric>(`/openings/${openingId}/ranking-rubric`);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("weights")}</CardTitle>
        <p className="text-sm text-muted-foreground">{t("weightsHint")}</p>
      </CardHeader>
      <CardContent>
        {rubric.error && <ErrorNotice error={rubric.error} />}
        {rubric.isPending ? (
          <TableCardSkeleton />
        ) : (
          rubric.data && (
            <WeightsForm
              key={`${base}:${openingId}:${rubric.data.version}`}
              openingId={openingId}
              rubric={rubric.data}
            />
          )
        )}
      </CardContent>
    </Card>
  );
}

export function ApplicationRankings({
  applicationId,
}: {
  applicationId: string;
}) {
  const { t } = useTranslation("ranking");
  const [offset, setOffset] = useState(0);
  const action = useWorkspaceAction();
  const runs = useResource<Page<Ranking>>(
    `/applications/${applicationId}/rankings?limit=10&offset=${offset}`,
    {
      poll: (data) =>
        data?.items.some((r) =>
          ["queued", "running", "retry_wait"].includes(r.state),
        )
          ? 3000
          : false,
    },
  );
  const pending = runs.data?.items.some((r) =>
    ["queued", "running", "retry_wait"].includes(r.state),
  );
  function download(run: Ranking) {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(run, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `ranking-${run.id}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {action.canWrite && (
          <Button
            disabled={action.busy || !!pending}
            loading={action.busy}
            onClick={() =>
              void action.run(
                `/applications/${applicationId}/rankings`,
                "POST",
                {},
              )
            }
          >
            {t("run")}
          </Button>
        )}
        {action.error && <ErrorNotice error={action.error} />}
        {runs.error && <ErrorNotice error={runs.error} />}
        {pending && (
          <p role="status" className="text-sm text-muted-foreground">
            {t("pending")}
          </p>
        )}
        {runs.isPending ? (
          <TableCardSkeleton />
        ) : !runs.data?.items.length ? (
          <p className="text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          runs.data.items.map((run) => (
            <section key={run.id} className="rounded-xl border p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-medium">
                  {displayTime(run.created_at)}
                </p>
                <StatusBadge value={run.state} />
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                {t("versions", {
                  job: run.job_revision,
                  resume: run.resume_version,
                  rubric: run.rubric_version,
                })}{" "}
                · {t("model")}: {run.model}
              </p>
              {run.mode === "fake" && (
                <p className="mt-3 text-sm">{t("test")}</p>
              )}
              {run.failure_code && (
                <p className="mt-3 text-sm text-destructive">
                  {t("failure")}: {run.failure_code.replaceAll("_", " ")}
                </p>
              )}
              {run.result && (
                <>
                  <p className="mt-5 text-2xl font-semibold">
                    {t("score")}:{" "}
                    {run.result.score === null
                      ? t("unscored")
                      : `${run.result.score}/100`}
                  </p>
                  <p className="mt-2 text-sm">
                    {t("coverage", { count: run.result.assessed_weight })}
                  </p>
                  {run.result.provisional && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      {t("provisional")}
                    </p>
                  )}
                  <div className="mt-5 grid gap-4 lg:grid-cols-2">
                    {run.result.sections.map((s) => (
                      <div
                        key={s.section}
                        className="rounded-xl bg-muted/40 p-4"
                      >
                        <h4 className="font-medium">
                          {t(s.section)} ·{" "}
                          {s.rating === null
                            ? t("notAssessed")
                            : `${s.rating}/5`}
                        </h4>
                        <p className="mt-2 text-sm">{s.reason}</p>
                        <p className="mt-3 text-xs text-muted-foreground">
                          {t("configured")}: {s.configured_weight}% ·{" "}
                          {t("effective")}: {s.effective_weight.toFixed(2)}% ·{" "}
                          {t("contribution")}: {s.contribution.toFixed(2)}
                        </p>
                        {s.evidence.length > 0 && (
                          <details className="mt-3">
                            <summary className="cursor-pointer text-sm">
                              {t("evidence")}
                            </summary>
                            {s.evidence.map((e, i) => (
                              <blockquote
                                key={i}
                                className="mt-3 border-l-2 pl-3 text-xs"
                              >
                                <p>
                                  {t("page", { page: e.page })} ·{" "}
                                  {t("sourceSpan", {
                                    start: e.start,
                                    end: e.end,
                                  })}
                                </p>
                                <p className="mt-2 whitespace-pre-wrap text-muted-foreground">
                                  {e.quote}
                                </p>
                              </blockquote>
                            ))}
                          </details>
                        )}
                      </div>
                    ))}
                  </div>
                  <Button
                    className="mt-4"
                    variant="outline"
                    onClick={() => download(run)}
                  >
                    {t("export")}
                  </Button>
                </>
              )}
            </section>
          ))
        )}
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={!offset}
            onClick={() => setOffset(offset - 10)}
          >
            {t("previous")}
          </Button>
          <Button
            variant="outline"
            disabled={runs.data?.items.length !== 10 || offset >= 10000}
            onClick={() => setOffset(offset + 10)}
          >
            {t("next")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
