"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Field, FieldLabel, FieldGroup } from "@/components/ui/field";
import { ErrorNotice } from "@/features/dashboard/ui";
import { TableCardSkeleton } from "@/components/loading-skeletons";

export type Question = {
  id: string;
  label: string;
  kind: "text" | "number" | "choice" | "boolean";
  required: boolean;
  options: string[];
  preferred_answer?: string | number | boolean | null;
  points?: number;
};
type PublicJob = {
  id: string;
  company: string;
  title: string;
  description: string;
  revision: number;
  consent_text: string;
  questions: Question[];
  details: { location?: string; employment_type?: string; department?: string };
};
async function publicApi<T>(
  path: string,
  init?: RequestInit,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`/api/careers/jobs${path}`, {
    ...init,
    signal,
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok)
    throw new Error(
      data.error?.message ?? "The application could not be completed.",
    );
  return data;
}

export function CareerDirectory() {
  const { t } = useTranslation("careers");
  const jobs = useQuery({
    queryKey: ["public-careers"],
    queryFn: ({ signal }) =>
      publicApi<{ items: PublicJob[] }>("", undefined, signal),
  });
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-8 px-5 py-12">
      <header>
        <h1 className="text-4xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="mt-3 text-muted-foreground">{t("description")}</p>
      </header>
      {jobs.error && <ErrorNotice error={jobs.error} />}
      {jobs.isPending ? (
        <TableCardSkeleton />
      ) : !jobs.data?.items.length ? (
        <p>{t("empty")}</p>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {jobs.data.items.map((job) => (
            <Card key={job.id}>
              <CardHeader>
                <p className="text-sm text-muted-foreground">{job.company}</p>
                <CardTitle>{job.title}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <p className="text-sm">
                  {[job.details.location, job.details.employment_type]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <Button
                  nativeButton={false}
                  render={<Link href={`/careers/${job.id}`} />}
                >
                  {t("apply")}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}

export function PublicJobApplication({ id }: { id: string }) {
  const { t } = useTranslation("careers");
  const job = useQuery({
    queryKey: ["public-careers", id],
    queryFn: ({ signal }) => publicApi<PublicJob>(`/${id}`, undefined, signal),
  });
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState("");
  const request = useRef<{ fingerprint: string; key: string } | null>(null);
  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!job.data || busy) return;
    const fields = new FormData(event.currentTarget);
    const answers: Record<string, string | number | boolean | null> = {};
    for (const q of job.data.questions) {
      const value = String(fields.get(`q-${q.id}`) ?? "");
      answers[q.id] = !value
        ? null
        : q.kind === "number"
          ? Number(value)
          : q.kind === "boolean"
            ? value === "yes"
            : value;
    }
    const source: Record<string, string> = {};
    const search = new URLSearchParams(window.location.search);
    for (const key of [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_content",
      "utm_term",
    ]) {
      const value = search.get(key);
      if (value) source[key] = value.slice(0, 200);
    }
    const payload = {
      name: fields.get("name"),
      email: fields.get("email"),
      form_revision: job.data.revision,
      consent: fields.get("consent") === "on",
      answers,
      source,
    };
    const file = fields.get("file") as File;
    if (!file?.size || file.size > 10 * 1024 * 1024) {
      setError(new Error(t("cvHint")));
      return;
    }
    const fingerprint = JSON.stringify([
      payload,
      file.name,
      file.size,
      file.lastModified,
    ]);
    if (request.current?.fingerprint !== fingerprint)
      request.current = { fingerprint, key: crypto.randomUUID() };
    const data = new FormData();
    data.set("payload", JSON.stringify(payload));
    data.set("file", file);
    setBusy(true);
    setError(null);
    try {
      const result = await publicApi<{ receipt: string }>(`/${id}/apply`, {
        method: "POST",
        headers: { "Idempotency-Key": request.current.key },
        body: data,
      });
      setReceipt(result.receipt);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause : new Error("Submission failed."),
      );
    } finally {
      setBusy(false);
    }
  }
  if (job.isPending)
    return (
      <main className="mx-auto max-w-4xl p-8">
        <TableCardSkeleton />
      </main>
    );
  if (job.error)
    return (
      <main className="mx-auto max-w-4xl p-8">
        <ErrorNotice error={job.error} />
      </main>
    );
  if (!job.data) return null;
  const detail = job.data;
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col gap-7 px-5 py-10">
      <Link className="text-sm underline" href="/careers">
        {t("back")}
      </Link>
      <header>
        <p className="text-sm text-muted-foreground">{detail.company}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          {detail.title}
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {[detail.details.location, detail.details.employment_type]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </header>
      <p className="whitespace-pre-wrap leading-7">{detail.description}</p>
      {receipt ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("received")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p>{t("receivedDescription")}</p>
            <p className="mt-3 break-all text-sm">
              {t("receipt")}: {receipt}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{t("apply")}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit}>
              <fieldset disabled={busy}>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="apply-name">{t("name")}</FieldLabel>
                    <Input
                      id="apply-name"
                      name="name"
                      required
                      maxLength={200}
                      autoComplete="name"
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="apply-email">{t("email")}</FieldLabel>
                    <Input
                      id="apply-email"
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="apply-file">{t("cv")}</FieldLabel>
                    <Input
                      id="apply-file"
                      name="file"
                      type="file"
                      required
                      accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                    />
                    <p className="text-xs text-muted-foreground">
                      {t("cvHint")}
                    </p>
                  </Field>
                  {detail.questions.map((q) => (
                    <Field key={q.id}>
                      <FieldLabel htmlFor={`q-${q.id}`}>
                        {q.label} · {t(q.required ? "required" : "optional")}
                      </FieldLabel>
                      {q.kind === "choice" || q.kind === "boolean" ? (
                        <NativeSelect
                          id={`q-${q.id}`}
                          name={`q-${q.id}`}
                          required={q.required}
                          defaultValue=""
                        >
                          <NativeSelectOption value="">
                            {t("choose")}
                          </NativeSelectOption>
                          {q.kind === "boolean" ? (
                            <>
                              <NativeSelectOption value="yes">
                                {t("yes")}
                              </NativeSelectOption>
                              <NativeSelectOption value="no">
                                {t("no")}
                              </NativeSelectOption>
                            </>
                          ) : (
                            q.options.map((o) => (
                              <NativeSelectOption key={o} value={o}>
                                {o}
                              </NativeSelectOption>
                            ))
                          )}
                        </NativeSelect>
                      ) : q.kind === "number" ? (
                        <Input
                          id={`q-${q.id}`}
                          name={`q-${q.id}`}
                          type="number"
                          step="any"
                          required={q.required}
                          min={-1e9}
                          max={1e9}
                        />
                      ) : (
                        <Textarea
                          id={`q-${q.id}`}
                          name={`q-${q.id}`}
                          required={q.required}
                          maxLength={4000}
                        />
                      )}
                    </Field>
                  ))}
                  <label className="flex items-start gap-3 text-sm">
                    <input
                      type="checkbox"
                      name="consent"
                      required
                      className="mt-1 size-4"
                    />
                    <span>{detail.consent_text}</span>
                  </label>
                  {error && <ErrorNotice error={error} />}
                  <Button type="submit" loading={busy}>
                    {t(busy ? "submitting" : "submit")}
                  </Button>
                </FieldGroup>
              </fieldset>
            </form>
          </CardContent>
        </Card>
      )}
    </main>
  );
}
