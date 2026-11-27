"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  PageIntro,
  ErrorNotice,
  StatusBadge,
  useResource,
} from "@/features/dashboard/ui";
import { useBusiness } from "@/features/dashboard/business-context";
import { displayTime } from "@/features/recruitment/api";
import type { Page } from "@/features/recruitment/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { TableCardSkeleton } from "@/components/loading-skeletons";
import { useWorkspaceAction } from "./hooks";
import type { HiringApplication } from "./types";

type Interview = {
  id: string;
  application_id: string;
  candidate_id: string;
  candidate_name: string | null;
  opening_title: string;
  interviewer_id: string;
  interviewer_name: string;
  starts_at: string;
  ends_at: string;
  mode: string;
  location: string;
  questions: string[];
  status: string;
  revision: number;
};
type Scorecard = {
  id: string;
  author_id: string;
  score: number;
  summary: string;
  recommendation: string;
  criteria: { criterion: string; rating: number; evidence: string }[];
};
const criteria = ["technical", "problem_solving", "communication"] as const;
const ist = (value: FormDataEntryValue | null) => `${String(value)}:00+05:30`;

function TimeFields({ prefix }: { prefix: string }) {
  const { t } = useTranslation("interviews");
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Field>
        <FieldLabel htmlFor={`${prefix}-start`}>{t("starts")}</FieldLabel>
        <Input
          id={`${prefix}-start`}
          name="start"
          type="datetime-local"
          required
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${prefix}-duration`}>{t("duration")}</FieldLabel>
        <Input
          id={`${prefix}-duration`}
          name="duration"
          type="number"
          min={15}
          max={120}
          defaultValue={30}
          required
        />
      </Field>
    </div>
  );
}

function Scorecards({ interview }: { interview: Interview }) {
  const { t } = useTranslation("interviews");
  const { userId } = useBusiness();
  const action = useWorkspaceAction();
  const cards = useResource<{ items: Scorecard[] }>(
    `/interviews/${interview.id}/scorecards`,
  );
  const permitted =
    action.canWrite &&
    (userId === interview.interviewer_id ||
      action.role === "admin" ||
      action.role === "manager");
  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    await action.run(`/interviews/${interview.id}/scorecards`, "POST", {
      recommendation: fields.get("recommendation"),
      summary: fields.get("summary"),
      criteria: criteria.map((criterion) => ({
        criterion,
        rating: Number(fields.get(`${criterion}-rating`)),
        evidence: fields.get(`${criterion}-evidence`),
      })),
    });
  }
  return (
    <div className="flex flex-col gap-5 border-t pt-5">
      <h3 className="font-semibold">{t("questions")}</h3>
      <ol className="list-decimal space-y-2 pl-5 text-sm">
        {interview.questions.map((q, i) => (
          <li key={i}>{q}</li>
        ))}
      </ol>
      {cards.error && <ErrorNotice error={cards.error} />}
      {cards.data?.items.map((card) => (
        <section key={card.id} className="rounded-xl bg-muted/40 p-4">
          <p className="font-semibold">
            {t("score")}: {card.score}/100 · {t(card.recommendation)}
          </p>
          <p className="mt-2 whitespace-pre-wrap text-sm">{card.summary}</p>
          {card.criteria.map((item) => (
            <div key={item.criterion} className="mt-4 text-sm">
              <p className="font-medium">
                {t(item.criterion)}: {item.rating}/5
              </p>
              <p className="whitespace-pre-wrap text-muted-foreground">
                {item.evidence}
              </p>
            </div>
          ))}
        </section>
      ))}
      {!cards.isPending && cards.data?.items.length === 0 && (
        <p className="text-sm text-muted-foreground">{t("noScorecards")}</p>
      )}
      {permitted &&
        interview.status === "completed" &&
        cards.data &&
        !cards.data.items.some((c) => c.author_id === userId) && (
          <form onSubmit={submit}>
            <fieldset disabled={action.busy}>
              <FieldGroup>
                <h3 className="font-semibold">{t("scorecard")}</h3>
                <p className="text-xs text-muted-foreground">
                  {t("scorecardHint")}
                </p>
                {criteria.map((c) => (
                  <div key={c} className="rounded-xl border p-4">
                    <h4 className="mb-3 text-sm font-medium">{t(c)}</h4>
                    <FieldGroup>
                      <Field>
                        <FieldLabel htmlFor={`${interview.id}-${c}-rating`}>
                          {t("rating")}
                        </FieldLabel>
                        <Input
                          id={`${interview.id}-${c}-rating`}
                          name={`${c}-rating`}
                          type="number"
                          min={0}
                          max={5}
                          required
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor={`${interview.id}-${c}-evidence`}>
                          {t("evidence")}
                        </FieldLabel>
                        <Textarea
                          id={`${interview.id}-${c}-evidence`}
                          name={`${c}-evidence`}
                          minLength={10}
                          maxLength={3000}
                          required
                        />
                      </Field>
                    </FieldGroup>
                  </div>
                ))}
                <Field>
                  <FieldLabel htmlFor={`${interview.id}-recommendation`}>
                    {t("recommendation")}
                  </FieldLabel>
                  <NativeSelect
                    id={`${interview.id}-recommendation`}
                    name="recommendation"
                    defaultValue="hold"
                  >
                    {["advance", "hold", "do_not_advance"].map((v) => (
                      <NativeSelectOption key={v} value={v}>
                        {t(v)}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </Field>
                <Field>
                  <FieldLabel htmlFor={`${interview.id}-summary`}>
                    {t("summary")}
                  </FieldLabel>
                  <Textarea
                    id={`${interview.id}-summary`}
                    name="summary"
                    minLength={10}
                    maxLength={5000}
                    required
                  />
                </Field>
                {action.error && <ErrorNotice error={action.error} />}
                <Button type="submit" loading={action.busy}>
                  {t("scorecard")}
                </Button>
              </FieldGroup>
            </fieldset>
          </form>
        )}
    </div>
  );
}

function InterviewCard({ interview }: { interview: Interview }) {
  const { t } = useTranslation("interviews");
  const action = useWorkspaceAction();
  const [details, setDetails] = useState(false);
  const [operation, setOperation] = useState("reschedule");
  async function update(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    await action.run(`/interviews/${interview.id}/actions`, "POST", {
      action: operation,
      expected_revision: interview.revision,
      reason: fields.get("reason"),
      ...(operation === "reschedule"
        ? {
            starts_at: ist(fields.get("start")),
            duration_minutes: Number(fields.get("duration")),
          }
        : {}),
    });
  }
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>
            <Link
              href={`/dashboard/candidates/${interview.candidate_id}`}
              className="hover:underline"
            >
              {interview.candidate_name ?? interview.candidate_id}
            </Link>
          </CardTitle>
          <StatusBadge value={interview.status} />
        </div>
        <p className="text-sm text-muted-foreground">
          {interview.opening_title}
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="text-sm">
          <p className="font-medium">
            {displayTime(interview.starts_at)} —{" "}
            {displayTime(interview.ends_at)}
          </p>
          <p className="mt-2">
            {t("interviewer")}: {interview.interviewer_name}
          </p>
          <p>
            {t(interview.mode)} · {interview.location}
          </p>
        </div>
        {action.canWrite && interview.status === "scheduled" && (
          <details>
            <summary className="cursor-pointer text-sm font-medium">
              {t("actions")}
            </summary>
            <form className="mt-4" onSubmit={update}>
              <fieldset disabled={action.busy}>
                <FieldGroup>
                  <NativeSelect
                    aria-label={t("actions")}
                    value={operation}
                    onChange={(e) => setOperation(e.target.value)}
                  >
                    {["reschedule", "complete", "no_show", "cancel"].map(
                      (v) => (
                        <NativeSelectOption key={v} value={v}>
                          {t(v)}
                        </NativeSelectOption>
                      ),
                    )}
                  </NativeSelect>
                  {operation === "reschedule" && (
                    <TimeFields prefix={interview.id} />
                  )}
                  <Field>
                    <FieldLabel htmlFor={`${interview.id}-reason`}>
                      {t("reason")}
                    </FieldLabel>
                    <Textarea
                      id={`${interview.id}-reason`}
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
          </details>
        )}
        <Button variant="outline" onClick={() => setDetails(!details)}>
          {t("details")}
        </Button>
        {details && <Scorecards interview={interview} />}
      </CardContent>
    </Card>
  );
}

export function CompanyInterviews() {
  const { t } = useTranslation("interviews");
  const { base } = useBusiness();
  const action = useWorkspaceAction();
  const [offset, setOffset] = useState(0);
  const [appOffset, setAppOffset] = useState(0);
  const interviews = useResource<Page<Interview>>(
    `/interviews?limit=20&offset=${offset}`,
  );
  const apps = useResource<Page<HiringApplication>>(
    `/pipeline?limit=100&offset=${appOffset}`,
    { enabled: action.canWrite },
  );
  const members = useResource<
    {
      user_id: string;
      role: string;
      name: string | null;
      email: string | null;
    }[]
  >("/members", { enabled: action.canWrite });
  async function schedule(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    if (
      await action.run("/interviews", "POST", {
        application_id: fields.get("application"),
        interviewer_id: fields.get("interviewer"),
        starts_at: ist(fields.get("start")),
        duration_minutes: Number(fields.get("duration")),
        mode: fields.get("mode"),
        location: fields.get("location"),
        questions: String(fields.get("questions"))
          .split("\n")
          .map((q) => q.trim())
          .filter(Boolean),
      })
    )
      form.reset();
  }
  return (
    <div className="flex flex-col gap-6">
      <PageIntro title={t("title")} description={t("description")} />
      {action.canWrite && (
        <Card>
          <CardHeader>
            <CardTitle>{t("schedule")}</CardTitle>
            <p className="text-sm text-muted-foreground">
              {t("scheduledHint")}
            </p>
          </CardHeader>
          <CardContent>
            <form key={base} onSubmit={schedule}>
              <fieldset disabled={action.busy}>
                <FieldGroup>
                  {apps.error && <ErrorNotice error={apps.error} />}
                  {members.error && <ErrorNotice error={members.error} />}
                  <Field>
                    <FieldLabel htmlFor="schedule-application">
                      {t("application")}
                    </FieldLabel>
                    <NativeSelect
                      key={appOffset}
                      id="schedule-application"
                      name="application"
                      required
                      defaultValue=""
                    >
                      <NativeSelectOption value="">
                        {t("chooseApplication")}
                      </NativeSelectOption>
                      {apps.data?.items
                        .filter(
                          (a) =>
                            !["rejected", "withdrawn", "hired"].includes(
                              a.stage,
                            ),
                        )
                        .map((a) => (
                          <NativeSelectOption key={a.id} value={a.id}>
                            {a.candidate_name ?? a.id} · {a.opening_title}
                          </NativeSelectOption>
                        ))}
                    </NativeSelect>
                    <p className="text-xs text-muted-foreground">
                      {t("applicationPage")}
                    </p>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={!appOffset}
                        onClick={() => setAppOffset(appOffset - 100)}
                      >
                        {t("previous")}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={
                          apps.data?.items.length !== 100 || appOffset >= 10000
                        }
                        onClick={() => setAppOffset(appOffset + 100)}
                      >
                        {t("next")}
                      </Button>
                    </div>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="schedule-interviewer">
                      {t("interviewer")}
                    </FieldLabel>
                    <NativeSelect
                      id="schedule-interviewer"
                      name="interviewer"
                      required
                      defaultValue=""
                    >
                      <NativeSelectOption value="">
                        {t("chooseInterviewer")}
                      </NativeSelectOption>
                      {members.data
                        ?.filter((m) => m.role !== "viewer")
                        .map((m) => (
                          <NativeSelectOption key={m.user_id} value={m.user_id}>
                            {m.name || m.email || m.user_id}
                          </NativeSelectOption>
                        ))}
                    </NativeSelect>
                  </Field>
                  <TimeFields prefix="schedule" />
                  <Field>
                    <FieldLabel htmlFor="schedule-mode">{t("mode")}</FieldLabel>
                    <NativeSelect
                      id="schedule-mode"
                      name="mode"
                      defaultValue="video"
                    >
                      {["video", "phone", "onsite"].map((v) => (
                        <NativeSelectOption key={v} value={v}>
                          {t(v)}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="schedule-location">
                      {t("location")}
                    </FieldLabel>
                    <Input
                      id="schedule-location"
                      name="location"
                      minLength={3}
                      maxLength={1000}
                      required
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="schedule-questions">
                      {t("questions")}
                    </FieldLabel>
                    <Textarea
                      id="schedule-questions"
                      name="questions"
                      maxLength={40000}
                    />
                    <p className="text-xs text-muted-foreground">
                      {t("questionsHint")}
                    </p>
                  </Field>
                  {action.error && <ErrorNotice error={action.error} />}
                  <Button type="submit" loading={action.busy}>
                    {t("schedule")}
                  </Button>
                </FieldGroup>
              </fieldset>
            </form>
          </CardContent>
        </Card>
      )}
      {interviews.error && <ErrorNotice error={interviews.error} />}
      {interviews.isPending ? (
        <TableCardSkeleton />
      ) : interviews.data?.items.length ? (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          {interviews.data.items.map((row) => (
            <InterviewCard key={`${base}:${row.id}`} interview={row} />
          ))}
        </div>
      ) : (
        <p className="text-muted-foreground">{t("empty")}</p>
      )}
      <div className="flex gap-2">
        <Button
          variant="outline"
          disabled={!offset}
          onClick={() => setOffset(offset - 20)}
        >
          {t("previous")}
        </Button>
        <Button
          variant="outline"
          disabled={interviews.data?.items.length !== 20 || offset >= 10000}
          onClick={() => setOffset(offset + 20)}
        >
          {t("next")}
        </Button>
      </div>
    </div>
  );
}
