"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useBusiness } from "@/features/dashboard/business-context";
import {
  ErrorNotice,
  PageIntro,
  StatusBadge,
  useResource,
} from "@/features/dashboard/ui";
import { api } from "@/features/recruitment/api";
import type { Page } from "@/features/recruitment/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Field, FieldLabel, FieldGroup } from "@/components/ui/field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { useWorkspaceAction } from "./hooks";
import type { HiringApplication } from "./types";

type Template = {
  id: string;
  name: string;
  subject: string;
  body: string;
  revision: number;
  archived: boolean;
};
type Preview = {
  recipient: string;
  subject: string;
  body: string;
  fingerprint: string;
  smtp_configured: boolean;
};
type Preference = { blocked: boolean; reason: string | null; revision: number };
type Notification = {
  id: string;
  recipient: string;
  subject: string;
  state: string;
  error_code: string | null;
};

function NotificationHistory() {
  const { t } = useTranslation("companyEmail");
  const [offset, setOffset] = useState(0);
  const mail = useResource<Page<Notification>>(
    `/notifications?limit=20&offset=${offset}`,
    { poll: true },
  );
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("history")}</CardTitle>
        <p className="text-sm text-muted-foreground">{t("historyHint")}</p>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {mail.error && <ErrorNotice error={mail.error} />}
        {mail.data?.items.length === 0 && (
          <p className="text-sm text-muted-foreground">{t("historyEmpty")}</p>
        )}
        {mail.data?.items.map((n) => (
          <div
            key={n.id}
            className="flex flex-wrap items-center justify-between gap-3 border-b pb-3"
          >
            <div className="text-sm">
              <p>{n.subject}</p>
              <p className="text-muted-foreground">{n.recipient}</p>
              {n.error_code && (
                <p className="text-destructive">
                  {n.error_code.replaceAll("_", " ")}
                </p>
              )}
            </div>
            <StatusBadge value={n.state} />
          </div>
        ))}
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={!offset}
            onClick={() => setOffset(offset - 20)}
          >
            {t("previousHistory")}
          </Button>
          <Button
            variant="outline"
            disabled={mail.data?.items.length !== 20 || offset >= 10000}
            onClick={() => setOffset(offset + 20)}
          >
            {t("nextHistory")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function Preference({ candidate }: { candidate: string }) {
  const { t } = useTranslation("companyEmail");
  const state = useResource<Preference>(
    `/candidates/${candidate}/email-preference`,
  );
  const action = useWorkspaceAction();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("preference")}</CardTitle>
      </CardHeader>
      <CardContent>
        {state.error && <ErrorNotice error={state.error} />}
        {state.data && (
          <form
            key={state.data.revision}
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              void action.run(
                `/candidates/${candidate}/email-preference`,
                "PATCH",
                {
                  blocked: data.get("blocked") === "on",
                  reason: data.get("reason"),
                  expected_revision: state.data!.revision,
                },
              );
            }}
          >
            <fieldset disabled={!action.canWrite || action.busy}>
              <FieldGroup>
                <p className="text-sm text-muted-foreground">
                  {t("preferenceHint")}
                </p>
                <label className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    name="blocked"
                    defaultChecked={state.data.blocked}
                  />
                  {t("blocked")}
                </label>
                <Field>
                  <FieldLabel htmlFor="email-preference-reason">
                    {t("reason")}
                  </FieldLabel>
                  <Input
                    id="email-preference-reason"
                    name="reason"
                    defaultValue={state.data.reason ?? ""}
                    minLength={3}
                    maxLength={500}
                    required
                  />
                </Field>
                {action.error && <ErrorNotice error={action.error} />}
                {action.canWrite && (
                  <Button type="submit" loading={action.busy}>
                    {t("savePreference")}
                  </Button>
                )}
              </FieldGroup>
            </fieldset>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

function TemplateEditor({ template }: { template?: Template }) {
  const { t } = useTranslation("companyEmail");
  const action = useWorkspaceAction();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{template?.name ?? t("newTemplate")}</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              data = new FormData(form);
            const payload = {
              name: data.get("name"),
              subject: data.get("subject"),
              body: data.get("body"),
            };
            const saved = await action.run(
              template ? `/email-templates/${template.id}` : "/email-templates",
              template ? "PATCH" : "POST",
              template
                ? {
                    ...payload,
                    archived: data.get("archived") === "on",
                    expected_revision: template.revision,
                  }
                : payload,
            );
            if (saved && !template) form.reset();
          }}
        >
          <fieldset disabled={action.busy}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor={`template-${template?.id ?? "new"}-name`}>
                  {t("templateName")}
                </FieldLabel>
                <Input
                  id={`template-${template?.id ?? "new"}-name`}
                  name="name"
                  defaultValue={template?.name}
                  required
                  maxLength={100}
                />
              </Field>
              <Field>
                <FieldLabel
                  htmlFor={`template-${template?.id ?? "new"}-subject`}
                >
                  {t("subject")}
                </FieldLabel>
                <Input
                  id={`template-${template?.id ?? "new"}-subject`}
                  name="subject"
                  defaultValue={template?.subject}
                  required
                  maxLength={200}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor={`template-${template?.id ?? "new"}-body`}>
                  {t("body")}
                </FieldLabel>
                <Textarea
                  id={`template-${template?.id ?? "new"}-body`}
                  name="body"
                  defaultValue={template?.body}
                  required
                  maxLength={20000}
                  rows={5}
                />
              </Field>
              {template && (
                <label className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    name="archived"
                    defaultChecked={template.archived}
                  />
                  {t("archived")}
                </label>
              )}
              {action.error && <ErrorNotice error={action.error} />}
              <Button type="submit" loading={action.busy}>
                {t("saveTemplate")}
              </Button>
            </FieldGroup>
          </fieldset>
        </form>
      </CardContent>
    </Card>
  );
}

function EmailWorkspace() {
  const { t } = useTranslation("companyEmail");
  const { base } = useBusiness();
  const action = useWorkspaceAction();
  const [offset, setOffset] = useState(0);
  const [templateOffset, setTemplateOffset] = useState(0);
  const apps = useResource<Page<HiringApplication>>(
    `/pipeline?limit=100&offset=${offset}`,
  );
  const templates = useResource<Page<Template>>(
    `/email-templates?limit=20&offset=${templateOffset}`,
  );
  const [application, setApplication] = useState<HiringApplication | null>(
    null,
  );
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewError, setPreviewError] = useState<Error | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [queued, setQueued] = useState(false);
  const [editTemplates, setEditTemplates] = useState(false);
  const manage = action.role === "admin" || action.role === "manager";
  function invalidate() {
    setPreview(null);
    setConfirmed(false);
    setQueued(false);
  }
  return (
    <div className="flex flex-col gap-6">
      <PageIntro title={t("title")} description={t("description")} />
      <p className="text-sm text-muted-foreground">{t("scope")}</p>
      {action.canWrite && (
        <Card>
          <CardHeader>
            <CardTitle>{t("compose")}</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!base || !application || previewBusy) return;
                setPreviewBusy(true);
                setPreviewError(null);
                setPreview(null);
                setConfirmed(false);
                setQueued(false);
                try {
                  setPreview(
                    await api<Preview>(`${base}/email-preview`, {
                      method: "POST",
                      body: JSON.stringify({
                        application_id: application.id,
                        subject,
                        body,
                      }),
                    }),
                  );
                } catch (error) {
                  setPreviewError(
                    error instanceof Error
                      ? error
                      : new Error(t("previewFailed")),
                  );
                } finally {
                  setPreviewBusy(false);
                }
              }}
            >
              <fieldset disabled={previewBusy || action.busy}>
                <FieldGroup>
                  {apps.error && <ErrorNotice error={apps.error} />}
                  <Field>
                    <FieldLabel htmlFor="email-application">
                      {t("application")}
                    </FieldLabel>
                    <NativeSelect
                      id="email-application"
                      required
                      value={application?.id ?? ""}
                      onChange={(e) => {
                        setApplication(
                          apps.data?.items.find(
                            (a) => a.id === e.target.value,
                          ) ?? null,
                        );
                        invalidate();
                      }}
                    >
                      <NativeSelectOption value="">
                        {t("chooseApplication")}
                      </NativeSelectOption>
                      {apps.data?.items.map((a) => (
                        <NativeSelectOption key={a.id} value={a.id}>
                          {a.candidate_name ?? t("unnamed")} · {a.opening_title}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={!offset}
                      onClick={() => {
                        setOffset(offset - 100);
                        setApplication(null);
                        invalidate();
                      }}
                    >
                      {t("previousApplications")}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={
                        apps.data?.items.length !== 100 || offset >= 10000
                      }
                      onClick={() => {
                        setOffset(offset + 100);
                        setApplication(null);
                        invalidate();
                      }}
                    >
                      {t("nextApplications")}
                    </Button>
                  </div>
                  <Field>
                    <FieldLabel htmlFor="email-template-choice">
                      {t("useTemplate")}
                    </FieldLabel>
                    <NativeSelect
                      id="email-template-choice"
                      value=""
                      onChange={(e) => {
                        const item = templates.data?.items.find(
                          (v) => v.id === e.target.value,
                        );
                        if (item) {
                          setSubject(item.subject);
                          setBody(item.body);
                          invalidate();
                        }
                      }}
                    >
                      <NativeSelectOption value="">
                        {t("chooseTemplate")}
                      </NativeSelectOption>
                      {templates.data?.items
                        .filter((v) => !v.archived)
                        .map((v) => (
                          <NativeSelectOption key={v.id} value={v.id}>
                            {v.name}
                          </NativeSelectOption>
                        ))}
                    </NativeSelect>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="email-subject">
                      {t("subject")}
                    </FieldLabel>
                    <Input
                      id="email-subject"
                      value={subject}
                      onChange={(e) => {
                        setSubject(e.target.value);
                        invalidate();
                      }}
                      required
                      maxLength={200}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="email-body">{t("body")}</FieldLabel>
                    <Textarea
                      id="email-body"
                      value={body}
                      onChange={(e) => {
                        setBody(e.target.value);
                        invalidate();
                      }}
                      required
                      maxLength={20000}
                      rows={8}
                    />
                  </Field>
                  <p className="text-xs text-muted-foreground">
                    {t("variables")}
                  </p>
                  {previewError && <ErrorNotice error={previewError} />}
                  <Button type="submit" loading={previewBusy}>
                    {t("preview")}
                  </Button>
                </FieldGroup>
              </fieldset>
            </form>
            {preview && (
              <section className="mt-6 flex flex-col gap-4 rounded-xl border p-5">
                <h3 className="font-semibold">{t("preview")}</h3>
                <p className="break-all text-sm">
                  {t("to")}: {preview.recipient}
                </p>
                <p className="font-medium">{preview.subject}</p>
                <p className="whitespace-pre-wrap text-sm">{preview.body}</p>
                {!preview.smtp_configured && (
                  <p className="text-sm text-muted-foreground">
                    {t("smtpMissing")}
                  </p>
                )}
                <label className="flex items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    disabled={action.busy || queued}
                  />
                  {t("confirm")}
                </label>
                {action.error && <ErrorNotice error={action.error} />}
                <Button
                  loading={action.busy}
                  disabled={!confirmed || !preview.smtp_configured || queued}
                  onClick={async () => {
                    if (
                      application &&
                      (await action.run("/email-messages", "POST", {
                        application_id: application.id,
                        subject,
                        body,
                        expected_preview: preview.fingerprint,
                        confirmed: true,
                      }))
                    )
                      setQueued(true);
                  }}
                >
                  {t(queued ? "queued" : "send")}
                </Button>
                {queued && (
                  <p role="status" className="text-sm">
                    {t("queuedHint")}
                  </p>
                )}
              </section>
            )}
          </CardContent>
        </Card>
      )}
      {application && (
        <Preference
          key={application.candidate_id}
          candidate={application.candidate_id}
        />
      )}
      <NotificationHistory />
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{t("templates")}</h2>
        {templates.error && <ErrorNotice error={templates.error} />}
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={!templateOffset}
            onClick={() => setTemplateOffset(templateOffset - 20)}
          >
            {t("previousTemplates")}
          </Button>
          <Button
            variant="outline"
            disabled={
              templates.data?.items.length !== 20 || templateOffset >= 10000
            }
            onClick={() => setTemplateOffset(templateOffset + 20)}
          >
            {t("nextTemplates")}
          </Button>
          {manage && (
            <Button
              variant="outline"
              onClick={() => setEditTemplates(!editTemplates)}
            >
              {t(editTemplates ? "hideTemplates" : "manageTemplates")}
            </Button>
          )}
        </div>
        {manage && editTemplates && (
          <>
            <TemplateEditor />
            <div className="grid gap-5 lg:grid-cols-2">
              {templates.data?.items.map((item) => (
                <TemplateEditor
                  key={`${item.id}:${item.revision}`}
                  template={item}
                />
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export function CompanyEmailWorkspace() {
  const { base } = useBusiness();
  return <EmailWorkspace key={base} />;
}
