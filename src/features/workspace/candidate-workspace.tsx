"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useResource, ErrorNotice } from "@/features/dashboard/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Field, FieldLabel, FieldGroup } from "@/components/ui/field";
import { TableCardSkeleton } from "@/components/loading-skeletons";
import { displayTime } from "@/features/recruitment/api";
import type { Opening, Page } from "@/features/recruitment/types";
import { useWorkspaceAction } from "./hooks";
import { ApplicationCard, StageMove } from "./pipeline";
import type { Activity, HiringApplication, Pool } from "./types";
import { ApplicationRankings } from "./ranking";

export function CandidateApplications({ id }: { id: string }) {
  const { t } = useTranslation("workspace");
  const [offset, setOffset] = useState(0);
  const [moving, setMoving] = useState<HiringApplication | null>(null);
  const [ranking, setRanking] = useState<string | null>(null);
  const rows = useResource<Page<HiringApplication>>(
    `/candidates/${id}/applications?limit=100&offset=${offset}`,
    { poll: 30000 },
  );
  const jobs = useResource<Page<Opening>>("/openings?limit=100&status=active");
  const action = useWorkspaceAction();
  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (
      await action.run(`/candidates/${id}/applications`, "POST", {
        opening_id: new FormData(form).get("opening"),
      })
    )
      form.reset();
  }
  return (
    <div className="flex flex-col gap-5">
      {rows.error && <ErrorNotice error={rows.error} />}
      {jobs.error && <ErrorNotice error={jobs.error} />}
      {action.canWrite && (
        <Card>
          <CardHeader>
            <CardTitle>{t("addApplication")}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit}>
              <fieldset disabled={action.busy || jobs.isPending}>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="application-opening">
                      {t("chooseJob")}
                    </FieldLabel>
                    <NativeSelect
                      id="application-opening"
                      name="opening"
                      required
                      defaultValue=""
                    >
                      <NativeSelectOption value="" disabled>
                        {t("chooseJob")}
                      </NativeSelectOption>
                      {jobs.data?.items.map((job) => (
                        <NativeSelectOption key={job.id} value={job.id}>
                          {job.title}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                  {action.error && <ErrorNotice error={action.error} />}
                  <Button type="submit" loading={action.busy}>
                    {t("add")}
                  </Button>
                </FieldGroup>
              </fieldset>
            </form>
          </CardContent>
        </Card>
      )}
      {rows.isPending ? (
        <TableCardSkeleton />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.data?.items.map((app) => (
            <div key={app.id} className="flex flex-col gap-3">
              <ApplicationCard
                app={app}
                key={app.id}
                onMove={action.canWrite ? () => setMoving(app) : undefined}
              />
              <Button variant="outline" onClick={() => setRanking(app.id)}>
                {t("ranking:view")}
              </Button>
            </div>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <Button
          variant="outline"
          disabled={!offset}
          onClick={() => setOffset(offset - 100)}
        >
          {t("previous")}
        </Button>
        <Button
          variant="outline"
          disabled={rows.data?.items.length !== 100 || offset >= 10000}
          onClick={() => setOffset(offset + 100)}
        >
          {t("next")}
        </Button>
      </div>
      {moving && <StageMove app={moving} onClose={() => setMoving(null)} />}
      {ranking && rows.data?.items.some((app) => app.id === ranking) && (
        <ApplicationRankings key={ranking} applicationId={ranking} />
      )}
    </div>
  );
}

export function CandidateActivity({ id }: { id: string }) {
  const { t } = useTranslation("workspace");
  const activity = useResource<Activity>(`/candidates/${id}/activity`);
  const pools = useResource<Page<Pool>>("/talent-pools?limit=100");
  const action = useWorkspaceAction();
  async function note(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (
      await action.run(`/candidates/${id}/notes`, "POST", {
        body: new FormData(form).get("body"),
      })
    )
      form.reset();
  }
  async function tags(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    await action.run(`/candidates/${id}/tags`, "PATCH", {
      tags: String(new FormData(event.currentTarget).get("tags")).split(","),
      expected_revision: activity.data?.tags_revision ?? 0,
    });
  }
  async function addPool(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (
      await action.run(
        `/talent-pools/${new FormData(form).get("pool")}/members`,
        "POST",
        { candidate_id: id },
      )
    )
      form.reset();
  }
  return (
    <div className="flex flex-col gap-5">
      {activity.error && <ErrorNotice error={activity.error} />}
      {pools.error && <ErrorNotice error={pools.error} />}
      {action.error && <ErrorNotice error={action.error} />}
      {activity.isPending ? (
        <TableCardSkeleton />
      ) : (
        <>
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>{t("tags")}</CardTitle>
              </CardHeader>
              <CardContent>
                <form key={activity.data?.tags_revision} onSubmit={tags}>
                  <fieldset disabled={action.busy || !action.canWrite}>
                    <FieldGroup>
                      <Field>
                        <FieldLabel htmlFor="candidate-tags">
                          {t("tagsHint")}
                        </FieldLabel>
                        <Input
                          id="candidate-tags"
                          name="tags"
                          defaultValue={activity.data?.tags.join(", ")}
                        />
                      </Field>
                      <Button type="submit">{t("save")}</Button>
                    </FieldGroup>
                  </fieldset>
                </form>
              </CardContent>
            </Card>
            {action.canWrite && (
              <Card>
                <CardHeader>
                  <CardTitle>{t("addToPool")}</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={addPool}>
                    <fieldset disabled={action.busy}>
                      <FieldGroup>
                        <Field>
                          <FieldLabel htmlFor="candidate-pool">
                            {t("choosePool")}
                          </FieldLabel>
                          <NativeSelect
                            id="candidate-pool"
                            name="pool"
                            required
                            defaultValue=""
                          >
                            <NativeSelectOption value="" disabled>
                              {t("choosePool")}
                            </NativeSelectOption>
                            {pools.data?.items
                              .filter((p) => !p.archived)
                              .map((p) => (
                                <NativeSelectOption key={p.id} value={p.id}>
                                  {p.name}
                                </NativeSelectOption>
                              ))}
                          </NativeSelect>
                        </Field>
                        <Button type="submit">{t("add")}</Button>
                      </FieldGroup>
                    </fieldset>
                  </form>
                </CardContent>
              </Card>
            )}
          </div>
          {action.canWrite && (
            <Card>
              <CardHeader>
                <CardTitle>{t("note")}</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={note}>
                  <fieldset disabled={action.busy}>
                    <FieldGroup>
                      <Field>
                        <FieldLabel htmlFor="candidate-note">
                          {t("note")}
                        </FieldLabel>
                        <Textarea
                          id="candidate-note"
                          name="body"
                          required
                          maxLength={5000}
                        />
                      </Field>
                      <Button type="submit" loading={action.busy}>
                        {t("addNote")}
                      </Button>
                    </FieldGroup>
                  </fieldset>
                </form>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader>
              <CardTitle>{t("activity")}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              {!activity.data?.notes.length &&
                !activity.data?.events.length && (
                  <p className="text-sm text-muted-foreground">
                    {t("noActivity")}
                  </p>
                )}
              {activity.data?.notes.map((n) => (
                <article key={n.id}>
                  <p className="whitespace-pre-wrap text-sm">{n.body}</p>
                  <time className="text-xs text-muted-foreground">
                    {displayTime(n.created_at)}
                  </time>
                </article>
              ))}
              {activity.data?.events.map((e) => (
                <article key={e.id}>
                  <p className="text-sm font-medium">
                    {t(`stages.${e.from}`)} → {t(`stages.${e.to}`)}
                  </p>
                  <p className="whitespace-pre-wrap text-sm">{e.reason}</p>
                  <time className="text-xs text-muted-foreground">
                    {displayTime(e.created_at)}
                  </time>
                </article>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
