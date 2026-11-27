"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ErrorNotice, useResource } from "@/features/dashboard/ui";
import { useBusiness } from "@/features/dashboard/business-context";
import type { Opening, Page } from "@/features/recruitment/types";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { useWorkspaceAction } from "./hooks";

function EditQuestions({
  opening,
  draft,
}: {
  opening: Opening;
  draft?: string[];
}) {
  const { t } = useTranslation("authoring");
  const action = useWorkspaceAction();
  const [text, setText] = useState(opening.questions.join("\n"));
  async function save(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    await action.run(`/openings/${opening.id}`, "PATCH", {
      title: opening.title,
      job_description: opening.job_description,
      details: opening.details,
      expected_revision: opening.revision,
      questions: text
        .split("\n")
        .map((q) => q.trim())
        .filter(Boolean),
    });
  }
  return (
    <form onSubmit={save}>
      <fieldset disabled={!action.canWrite || action.busy}>
        <FieldGroup>
          <p className="text-sm text-muted-foreground">
            {t("questionVersion", { revision: opening.revision })}
          </p>
          <Field>
            <FieldLabel htmlFor="saved-job-questions">
              {t("questions")}
            </FieldLabel>
            <Textarea
              id="saved-job-questions"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={60000}
              rows={8}
            />
          </Field>
          <p className="text-xs text-muted-foreground">
            {t("questionSaveHint")}
          </p>
          {draft && action.canWrite && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setText(draft.join("\n"))}
            >
              {t("loadDraft")}
            </Button>
          )}
          {action.error && <ErrorNotice error={action.error} />}
          {action.canWrite && (
            <Button type="submit" loading={action.busy}>
              {t("saveQuestions")}
            </Button>
          )}
        </FieldGroup>
      </fieldset>
    </form>
  );
}

export function QuestionLibrary({ draft }: { draft?: string[] }) {
  const { t } = useTranslation("authoring");
  const { base } = useBusiness();
  const [selected, setSelected] = useState("");
  const [offset, setOffset] = useState(0);
  const jobs = useResource<Page<Opening>>(
    `/openings?limit=100&offset=${offset}`,
  );
  const opening = useResource<Opening>(`/openings/${selected}`, {
    enabled: !!selected && !!jobs.data?.items.some((j) => j.id === selected),
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("library")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {jobs.error && <ErrorNotice error={jobs.error} />}
        <NativeSelect
          aria-label={t("chooseJob")}
          value={
            jobs.data?.items.some((j) => j.id === selected) ? selected : ""
          }
          onChange={(e) => setSelected(e.target.value)}
        >
          <NativeSelectOption value="">{t("chooseJob")}</NativeSelectOption>
          {jobs.data?.items.map((j) => (
            <NativeSelectOption key={j.id} value={j.id}>
              {j.title}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={!offset}
            onClick={() => {
              setSelected("");
              setOffset(offset - 100);
            }}
          >
            {t("workspace:previous")}
          </Button>
          <Button
            variant="outline"
            disabled={jobs.data?.items.length !== 100 || offset >= 10000}
            onClick={() => {
              setSelected("");
              setOffset(offset + 100);
            }}
          >
            {t("workspace:next")}
          </Button>
        </div>
        {opening.error && <ErrorNotice error={opening.error} />}
        {selected &&
          opening.data &&
          jobs.data?.items.some((j) => j.id === selected) && (
            <EditQuestions
              key={`${base}:${opening.data.id}:${opening.data.revision}`}
              opening={opening.data}
              draft={draft}
            />
          )}
      </CardContent>
    </Card>
  );
}
