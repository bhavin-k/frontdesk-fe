"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useResource, ErrorNotice } from "@/features/dashboard/ui";
import { useWorkspaceAction } from "@/features/workspace/hooks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Field, FieldLabel, FieldGroup } from "@/components/ui/field";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { TableCardSkeleton } from "@/components/loading-skeletons";
import { displayTime } from "@/features/recruitment/api";
import type { Page } from "@/features/recruitment/types";
import type { Question } from "./public-careers";

type Publication = {
  id: string | null;
  enabled: boolean;
  revision: number;
  consent_text: string;
  questions: Question[];
};

function Editor({
  openingId,
  initial,
}: {
  openingId: string;
  initial: Publication;
}) {
  const { t } = useTranslation("careers");
  const [questions, setQuestions] = useState<Question[]>(initial.questions);
  const [copied, setCopied] = useState(false);
  const action = useWorkspaceAction();
  const manage = action.role === "admin" || action.role === "manager";
  function update(id: string, changes: Partial<Question>) {
    setQuestions((rows) =>
      rows.map((q) => (q.id === id ? { ...q, ...changes } : q)),
    );
  }
  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    await action.run(`/openings/${openingId}/publication`, "PATCH", {
      enabled: data.get("enabled") === "on",
      expected_revision: initial.revision,
      consent_text: data.get("consent"),
      questions,
    });
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("publication")}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {t("publicationDescription")}
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {initial.id && (
          <div className="flex flex-wrap gap-3">
            <Button
              nativeButton={false}
              variant="outline"
              render={
                <Link
                  href={`/careers/${initial.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
            >
              {t("link")}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                void navigator.clipboard
                  .writeText(`${window.location.origin}/careers/${initial.id}`)
                  .then(() => setCopied(true))
                  .catch(() => setCopied(false));
              }}
            >
              {t(copied ? "copied" : "share")}
            </Button>
          </div>
        )}
        <form onSubmit={submit}>
          <fieldset disabled={action.busy || !manage}>
            <FieldGroup>
              <label className="flex items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  name="enabled"
                  defaultChecked={initial.enabled}
                  className="size-4"
                />
                {t("enabled")}
              </label>
              <Field>
                <FieldLabel htmlFor="publication-consent">
                  {t("consentText")}
                </FieldLabel>
                <Textarea
                  id="publication-consent"
                  name="consent"
                  required
                  minLength={20}
                  maxLength={2000}
                  defaultValue={initial.consent_text}
                />
              </Field>
              <div className="flex flex-col gap-4">
                {questions.map((q, index) => (
                  <section
                    key={q.id}
                    className="flex flex-col gap-4 rounded-2xl border p-4"
                  >
                    <h3 className="font-medium">
                      {t("questionLabel")} {index + 1}
                    </h3>
                    <Field>
                      <FieldLabel htmlFor={`label-${q.id}`}>
                        {t("questionLabel")}
                      </FieldLabel>
                      <Input
                        id={`label-${q.id}`}
                        required
                        maxLength={300}
                        value={q.label}
                        onChange={(e) =>
                          update(q.id, { label: e.target.value })
                        }
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor={`type-${q.id}`}>
                        {t("questionType")}
                      </FieldLabel>
                      <NativeSelect
                        id={`type-${q.id}`}
                        value={q.kind}
                        onChange={(e) =>
                          update(q.id, {
                            kind: e.target.value as Question["kind"],
                            options: [],
                            preferred_answer: null,
                            points: 0,
                          })
                        }
                      >
                        {["text", "number", "choice", "boolean"].map((kind) => (
                          <NativeSelectOption key={kind} value={kind}>
                            {t(kind)}
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                    </Field>
                    {q.kind === "choice" && (
                      <Field>
                        <FieldLabel htmlFor={`options-${q.id}`}>
                          {t("options")}
                        </FieldLabel>
                        <Input
                          id={`options-${q.id}`}
                          required
                          value={q.options.join(",")}
                          onChange={(e) =>
                            update(q.id, { options: e.target.value.split(",") })
                          }
                        />
                      </Field>
                    )}
                    <label className="flex items-center gap-3 text-sm">
                      <input
                        type="checkbox"
                        checked={q.required}
                        onChange={(e) =>
                          update(q.id, { required: e.target.checked })
                        }
                        className="size-4"
                      />
                      {t("required")}
                    </label>
                    <p className="text-xs text-muted-foreground">
                      {t("pointsHint")}
                    </p>
                    <Field>
                      <FieldLabel htmlFor={`preferred-${q.id}`}>
                        {t("preferred")}
                      </FieldLabel>
                      {q.kind === "boolean" ? (
                        <NativeSelect
                          id={`preferred-${q.id}`}
                          value={
                            q.preferred_answer == null
                              ? ""
                              : q.preferred_answer
                                ? "yes"
                                : "no"
                          }
                          onChange={(e) =>
                            update(q.id, {
                              preferred_answer: e.target.value
                                ? e.target.value === "yes"
                                : null,
                              ...(e.target.value ? {} : { points: 0 }),
                            })
                          }
                        >
                          <NativeSelectOption value="">
                            {t("noScoring")}
                          </NativeSelectOption>
                          <NativeSelectOption value="yes">
                            {t("yes")}
                          </NativeSelectOption>
                          <NativeSelectOption value="no">
                            {t("no")}
                          </NativeSelectOption>
                        </NativeSelect>
                      ) : (
                        <Input
                          id={`preferred-${q.id}`}
                          type={q.kind === "number" ? "number" : "text"}
                          step="any"
                          value={
                            q.preferred_answer == null
                              ? ""
                              : String(q.preferred_answer)
                          }
                          onChange={(e) =>
                            update(q.id, {
                              preferred_answer:
                                e.target.value === ""
                                  ? null
                                  : q.kind === "number"
                                    ? Number(e.target.value)
                                    : e.target.value,
                              ...(e.target.value ? {} : { points: 0 }),
                            })
                          }
                        />
                      )}
                    </Field>
                    <Field>
                      <FieldLabel htmlFor={`points-${q.id}`}>
                        {t("weight")}
                      </FieldLabel>
                      <Input
                        id={`points-${q.id}`}
                        type="number"
                        min={0}
                        max={100}
                        value={q.points ?? 0}
                        disabled={q.preferred_answer == null}
                        onChange={(e) =>
                          update(q.id, { points: Number(e.target.value) })
                        }
                      />
                    </Field>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        setQuestions((rows) =>
                          rows.filter((row) => row.id !== q.id),
                        )
                      }
                    >
                      {t("remove")}
                    </Button>
                  </section>
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={questions.length >= 5}
                onClick={() =>
                  setQuestions((rows) => [
                    ...rows,
                    {
                      id: `q_${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
                      label: "",
                      kind: "text",
                      required: true,
                      options: [],
                      preferred_answer: null,
                      points: 0,
                    },
                  ])
                }
              >
                {t("addQuestion")} ({questions.length}/5)
              </Button>
              {action.error && <ErrorNotice error={action.error} />}
              <Button type="submit" loading={action.busy}>
                {t("save")}
              </Button>
            </FieldGroup>
          </fieldset>
        </form>
      </CardContent>
    </Card>
  );
}

export function OpeningPublication({ openingId }: { openingId: string }) {
  const { t } = useTranslation(["careers", "workspace"]);
  const [offset, setOffset] = useState(0);
  const form = useResource<Publication>(`/openings/${openingId}/publication`);
  const applications = useResource<
    Page<{
      id: string;
      name: string;
      email: string;
      answers: Record<string, unknown>;
      questions: Question[];
      grading: { points: number; maximum: number };
      source: Record<string, string>;
      form_revision: number;
      created_at: string;
    }>
  >(`/openings/${openingId}/public-applications?limit=20&offset=${offset}`);
  return (
    <div className="flex flex-col gap-5">
      {form.error && <ErrorNotice error={form.error} />}
      {form.isPending ? (
        <TableCardSkeleton />
      ) : (
        form.data && (
          <Editor
            key={`${openingId}:${form.data.revision}`}
            openingId={openingId}
            initial={form.data}
          />
        )
      )}
      <Card>
        <CardHeader>
          <CardTitle>{t("answers")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {applications.error && <ErrorNotice error={applications.error} />}
          {applications.data?.items.length === 0 && (
            <p className="text-sm text-muted-foreground">{t("none")}</p>
          )}
          {applications.data?.items.map((a) => (
            <article key={a.id} className="rounded-xl border p-4">
              <h3 className="font-medium">{a.name}</h3>
              <p className="text-xs text-muted-foreground">
                {a.email} · {displayTime(a.created_at)} · {t("revision")}{" "}
                {a.form_revision}
              </p>
              {Object.entries(a.answers).map(([id, answer]) => (
                <p className="mt-2 text-sm" key={id}>
                  <strong>
                    {a.questions.find((q) => q.id === id)?.label ?? id}:{" "}
                  </strong>
                  {String(answer ?? "—")}
                </p>
              ))}
              <p className="mt-2 text-sm">
                {t("points")}: {a.grading.points}/{a.grading.maximum}
              </p>
              {a.source.utm_source && (
                <p className="text-xs">
                  {t("source")}: {a.source.utm_source}
                </p>
              )}
            </article>
          ))}
          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={!offset}
              onClick={() => setOffset(offset - 20)}
            >
              {t("workspace:previous")}
            </Button>
            <Button
              variant="outline"
              disabled={
                applications.data?.items.length !== 20 || offset >= 10000
              }
              onClick={() => setOffset(offset + 20)}
            >
              {t("workspace:next")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
