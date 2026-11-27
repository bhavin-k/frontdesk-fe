"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  PageIntro,
  ErrorNotice,
  EmptyState,
  useResource,
} from "@/features/dashboard/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TableCardSkeleton } from "@/components/loading-skeletons";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel, FieldGroup } from "@/components/ui/field";
import type { Page } from "@/features/recruitment/types";
import { displayTime } from "@/features/recruitment/api";
import { useWorkspaceAction } from "./hooks";
import { stages, transitions, type HiringApplication } from "./types";

export function StageMove({
  app,
  onClose,
  initialStage = "",
}: {
  app: HiringApplication;
  onClose: () => void;
  initialStage?: string;
}) {
  const { t } = useTranslation("workspace");
  const action = useWorkspaceAction();
  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (
      await action.run(`/applications/${app.id}/stage`, "POST", {
        stage: data.get("stage"),
        reason: data.get("reason"),
        expected_revision: app.revision,
      })
    )
      onClose();
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !action.busy) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("move")}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {app.candidate_name} · {app.opening_title}
        </p>
        <form onSubmit={submit}>
          <fieldset disabled={action.busy || !action.canWrite}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="stage-target">
                  {t("chooseStage")}
                </FieldLabel>
                <NativeSelect
                  id="stage-target"
                  name="stage"
                  required
                  defaultValue={initialStage}
                >
                  <NativeSelectOption value="" disabled>
                    {t("chooseStage")}
                  </NativeSelectOption>
                  {transitions[app.stage].map((stage) => (
                    <NativeSelectOption key={stage} value={stage}>
                      {t(`stages.${stage}`)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
              <Field>
                <FieldLabel htmlFor="stage-reason">{t("reason")}</FieldLabel>
                <Textarea
                  id="stage-reason"
                  name="reason"
                  required
                  minLength={3}
                  maxLength={2000}
                />
              </Field>
              {action.error && <ErrorNotice error={action.error} />}
              <Button type="submit" loading={action.busy}>
                {t("save")}
              </Button>
            </FieldGroup>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ApplicationCard({
  app,
  onMove,
}: {
  app: HiringApplication;
  onMove?: () => void;
}) {
  const { t } = useTranslation("workspace");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          <Link href={`/dashboard/candidates/${app.candidate_id}`}>
            {app.candidate_name ?? t("unknown")}
          </Link>
        </CardTitle>
        <p className="text-sm text-muted-foreground">{app.opening_title}</p>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="neutral">{t(`stages.${app.stage}`)}</Badge>
          <span className="text-sm">
            {app.score === null ? t("notScored") : `${app.score}/100`}
          </span>
        </div>
        <span className="text-xs text-muted-foreground">
          {displayTime(app.updated_at)}
        </span>
        <div className="flex flex-wrap gap-2">
          <Button
            nativeButton={false}
            size="sm"
            variant="outline"
            render={<Link href={`/dashboard/candidates/${app.candidate_id}`} />}
          >
            {t("view")}
          </Button>
          {onMove && transitions[app.stage].length > 0 && (
            <Button size="sm" variant="outline" onClick={onMove}>
              {t("move")}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function HiringPipeline() {
  const { t } = useTranslation("workspace");
  const [offset, setOffset] = useState(0);
  const [search, setSearch] = useState("");
  const [board, setBoard] = useState(true);
  const [moving, setMoving] = useState<HiringApplication | null>(null);
  const query = useResource<Page<HiringApplication>>(
    `/pipeline?limit=100&offset=${offset}`,
    { poll: 30000 },
  );
  const { canWrite } = useWorkspaceAction();
  const rows =
    query.data?.items.filter((a) =>
      `${a.candidate_name ?? ""} ${a.opening_title}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    ) ?? [];
  return (
    <div className="flex flex-col gap-6">
      <PageIntro
        title={t("pipeline")}
        description={t("pipelineDescription")}
        actions={
          <Button variant="outline" onClick={() => setBoard(!board)}>
            {t(board ? "list" : "board")}
          </Button>
        }
      />
      <Input
        aria-label={t("search")}
        placeholder={t("search")}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {query.error && (
        <ErrorNotice
          error={query.error}
          retry={() => {
            void query.refetch();
          }}
        />
      )}
      {query.isPending ? (
        <TableCardSkeleton />
      ) : !rows.length ? (
        <EmptyState
          title={t("noApplications")}
          description={t("pipelineDescription")}
        />
      ) : board ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {stages.map((stage) => (
            <section
              key={stage}
              className="flex min-w-0 flex-col gap-3 rounded-2xl bg-muted/35 p-3"
            >
              <h2 className="flex justify-between font-semibold">
                {t(`stages.${stage}`)}
                <span>{rows.filter((r) => r.stage === stage).length}</span>
              </h2>
              {rows
                .filter((r) => r.stage === stage)
                .map((app) => (
                  <ApplicationCard
                    key={app.id}
                    app={app}
                    onMove={canWrite ? () => setMoving(app) : undefined}
                  />
                ))}
            </section>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((app) => (
            <ApplicationCard
              key={app.id}
              app={app}
              onMove={canWrite ? () => setMoving(app) : undefined}
            />
          ))}
        </div>
      )}
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-muted-foreground">
          {t("pageNote", { count: query.data?.items.length ?? 0 })}
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={!offset || query.isPending}
            onClick={() => setOffset(Math.max(0, offset - 100))}
          >
            {t("previous")}
          </Button>
          <Button
            variant="outline"
            disabled={query.data?.items.length !== 100 || offset >= 10000}
            onClick={() => setOffset(offset + 100)}
          >
            {t("next")}
          </Button>
        </div>
      </div>
      {moving && <StageMove app={moving} onClose={() => setMoving(null)} />}
    </div>
  );
}
