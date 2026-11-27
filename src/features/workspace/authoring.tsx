"use client";

import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useBusiness } from "@/features/dashboard/business-context";
import { api } from "@/features/recruitment/api";
import { ErrorNotice, PageIntro, useResource } from "@/features/dashboard/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Field, FieldLabel, FieldGroup } from "@/components/ui/field";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { QuestionLibrary } from "./question-library";

export type JobDraft = {
  title: string;
  description: string;
  requirements: string;
  questions: string[];
};
export function useDraft<T>(kind: "job-description" | "interview-questions") {
  const { base } = useBusiness();
  const [result, setResult] = useState<{ draft: T; mode: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const request = useRef<{ body: string; key: string } | null>(null);
  async function generate(payload: unknown) {
    if (!base || busy) return;
    const body = JSON.stringify(payload);
    if (request.current?.body !== body)
      request.current = { body, key: crypto.randomUUID() };
    setBusy(true);
    setError(null);
    try {
      setResult(
        await api(`${base}/authoring/${kind}`, {
          method: "POST",
          body,
          headers: { "Idempotency-Key": request.current.key },
        }),
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause : new Error("Draft generation failed."),
      );
    } finally {
      setBusy(false);
    }
  }
  return { result, busy, error, generate };
}

export function JobDraftAssistant({
  onApply,
}: {
  onApply: (draft: JobDraft) => void;
}) {
  const { t } = useTranslation("authoring");
  const { business } = useBusiness();
  const draft = useDraft<JobDraft>("job-description");
  if (business?.role === "viewer") return null;
  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void draft.generate({
              title: data.get("title"),
              brief: data.get("brief"),
            });
          }}
        >
          <fieldset disabled={draft.busy}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="ai-job-title">{t("jobTitle")}</FieldLabel>
                <Input
                  id="ai-job-title"
                  name="title"
                  required
                  minLength={2}
                  maxLength={200}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="ai-job-brief">{t("brief")}</FieldLabel>
                <Textarea
                  id="ai-job-brief"
                  name="brief"
                  required
                  minLength={20}
                  maxLength={10000}
                />
              </Field>
              <Button type="submit" loading={draft.busy}>
                {t("generate")}
              </Button>
            </FieldGroup>
          </fieldset>
        </form>
        {draft.error && <ErrorNotice error={draft.error} />}
        {draft.result && (
          <div className="flex flex-col gap-4 rounded-xl bg-muted/40 p-4">
            {draft.result.mode === "fake" && (
              <p className="text-sm">{t("fake")}</p>
            )}
            <h3 className="font-semibold">{draft.result.draft.title}</h3>
            <p className="whitespace-pre-wrap text-sm">
              {draft.result.draft.description}
            </p>
            <p className="whitespace-pre-wrap text-sm">
              {draft.result.draft.requirements}
            </p>
            <p className="text-xs text-muted-foreground">{t("review")}</p>
            <Button type="button" onClick={() => onApply(draft.result!.draft)}>
              {t("apply")}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function QuestionStudio() {
  const { t } = useTranslation("authoring");
  const draft = useDraft<{
    questions: string[];
    evaluation_guidance: string[];
  }>("interview-questions");
  const { business } = useBusiness();
  return (
    <div className="flex flex-col gap-6">
      <PageIntro title={t("studio")} description={t("studioDescription")} />
      <QuestionLibrary draft={draft.result?.draft.questions} />
      <Card>
        <CardContent className="pt-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              void draft.generate({
                context: data.get("context"),
                difficulty: data.get("difficulty"),
              });
            }}
          >
            <fieldset disabled={draft.busy || business?.role === "viewer"}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="question-context">
                    {t("context")}
                  </FieldLabel>
                  <Textarea
                    id="question-context"
                    name="context"
                    required
                    minLength={20}
                    maxLength={12000}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="question-difficulty">
                    {t("difficulty")}
                  </FieldLabel>
                  <NativeSelect id="question-difficulty" name="difficulty">
                    {["junior", "intermediate", "senior"].map((d) => (
                      <NativeSelectOption key={d} value={d}>
                        {t(d)}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </Field>
                <Button type="submit" loading={draft.busy}>
                  {t("generate")}
                </Button>
              </FieldGroup>
            </fieldset>
          </form>
        </CardContent>
      </Card>
      {draft.error && <ErrorNotice error={draft.error} />}
      {draft.result && (
        <Card>
          <CardHeader>
            <CardTitle>{t("questions")}</CardTitle>
          </CardHeader>
          <CardContent>
            {draft.result.mode === "fake" && (
              <p className="mb-4 text-sm">{t("fake")}</p>
            )}
            <ol className="list-decimal space-y-3 pl-5">
              {draft.result.draft.questions.map((q, i) => (
                <li key={i} className="text-sm">
                  {q}
                </li>
              ))}
            </ol>
            <h3 className="mt-6 mb-3 font-semibold">{t("guidance")}</h3>
            <ul className="list-disc space-y-2 pl-5">
              {draft.result.draft.evaluation_guidance.map((g, i) => (
                <li key={i} className="text-sm">
                  {g}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function CompanyServices() {
  const { t } = useTranslation("authoring");
  const services = useResource<{
    email: { configured: boolean };
    ai: { configured: boolean; mode: string };
  }>("/company-services");
  const usage = useResource<{
    items: {
      kind: string;
      model: string;
      requests: number;
      input_tokens: number;
      output_tokens: number;
      estimated_cost_inr: string | null;
    }[];
    estimated_known_cost_inr: string;
    cost_inr: string | null;
    unpriced_models: string[];
    budget_inr: string | null;
    known_usage_over_budget: boolean;
  }>("/usage");
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("services")}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {t("servicesDescription")}
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {services.error && <ErrorNotice error={services.error} />}
        {services.data && (
          <>
            <div className="flex justify-between gap-3">
              <span>{t("ai")}</span>
              <Badge variant="neutral">
                {t(
                  services.data.ai.mode === "fake"
                    ? "testMode"
                    : services.data.ai.configured
                      ? "configured"
                      : "notConfigured",
                )}
              </Badge>
            </div>
            <div className="flex justify-between gap-3">
              <span>{t("email")}</span>
              <Badge variant="neutral">
                {t(
                  services.data.email.configured
                    ? "configured"
                    : "notConfigured",
                )}
              </Badge>
            </div>
          </>
        )}
        <h3 className="mt-4 font-semibold">{t("usage")}</h3>
        <p className="text-xs text-muted-foreground">{t("usageNote")}</p>
        {usage.error && <ErrorNotice error={usage.error} />}
        {usage.data && (
          <div className="rounded-xl border p-4 text-sm">
            <p>
              {t("knownCost")}: ₹{usage.data.estimated_known_cost_inr}
            </p>
            {!!usage.data.unpriced_models.length && (
              <p className="mt-2 text-muted-foreground">
                {t("unpriced")}: {usage.data.unpriced_models.join(", ")}
              </p>
            )}
            {usage.data.budget_inr && (
              <p className="mt-2">
                {t("budget")}: ₹{usage.data.budget_inr}
              </p>
            )}
            {usage.data.known_usage_over_budget && (
              <p className="mt-2 font-medium">{t("budgetExceeded")}</p>
            )}
          </div>
        )}
        {usage.data?.items.map((r) => (
          <div
            key={`${r.kind}:${r.model}`}
            className="rounded-xl bg-muted/40 p-3 text-sm"
          >
            <p className="font-medium">
              {r.kind.replaceAll("_", " ")} · {r.model}
            </p>
            <p>
              {t("requests")}: {r.requests} · {t("inputTokens")}:{" "}
              {r.input_tokens} · {t("outputTokens")}: {r.output_tokens}
            </p>
            {r.estimated_cost_inr !== null && (
              <p>
                {t("estimatedCost")}: ₹{r.estimated_cost_inr}
              </p>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
