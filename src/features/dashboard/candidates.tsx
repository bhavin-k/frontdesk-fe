"use client";

import Link from "next/link";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  api,
  candidatePagePath,
  isProcessing,
} from "@/features/recruitment/api";
import type { Page, Upload } from "@/features/recruitment/types";
import type {
  Candidate,
  CandidateSummary,
} from "@/features/recruitment/intake/types";
import { ApplicationReview } from "@/features/recruitment/application-review";
import { CandidateContactDetails } from "@/features/recruitment/candidate-contact-details";
import { useBusiness } from "./business-context";
import {
  PageIntro,
  EmptyState,
  ErrorNotice,
  StatusBadge,
  useResource,
} from "./ui";
import { ListPagination } from "./openings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableBody,
  TableCell,
  TableCard,
} from "@/components/ui/table";
import { TableCardSkeleton } from "@/components/loading-skeletons";

export function CandidatesPage() {
  const { t } = useTranslation("dashboard");
  const [offset, setOffset] = useState(0);
  const candidates = useResource<Page<CandidateSummary>>(
    candidatePagePath(offset),
    { poll: 30000, staleTime: 30000 },
  );
  return (
    <div className="flex flex-col gap-6">
      <PageIntro
        title={t("candidates.title")}
        description={t("candidates.description")}
      />
      {candidates.error && (
        <ErrorNotice
          error={candidates.error}
          retry={() => {
            void candidates.refetch();
          }}
        />
      )}
      {candidates.isPending ? (
        <TableCardSkeleton />
      ) : candidates.data?.items.length ? (
        <>
          <TableCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("candidates.name")}</TableHead>
                  <TableHead>{t("candidates.opening")}</TableHead>
                  <TableHead>{t("candidates.score")}</TableHead>
                  <TableHead>{t("candidates.status")}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {candidates.data.items.map((candidate) => (
                  <TableRow key={candidate.id}>
                    <TableCell>
                      <Link
                        className="font-medium hover:underline"
                        href={`/dashboard/candidates/${candidate.id}`}
                      >
                        {candidate.profile.name ?? t("candidates.unknown")}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {candidate.profile.email}
                      </p>
                    </TableCell>
                    <TableCell>
                      {candidate.no_matching_opening
                        ? t("candidates.noMatchingOpening")
                        : (candidate.opening_title ?? "—")}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {candidate.score === null
                        ? t("candidates.noScore")
                        : `${candidate.score}/100`}
                    </TableCell>
                    <TableCell>
                      <StatusBadge value={candidate.status} />
                    </TableCell>
                    <TableCell>
                      <Button
                        nativeButton={false}
                        variant="outline"
                        size="sm"
                        render={
                          <Link
                            href={`/dashboard/candidates/${candidate.id}`}
                          />
                        }
                      >
                        {t("candidates.view")}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>
          <ListPagination
            offset={offset}
            count={candidates.data.items.length}
            onChange={setOffset}
          />
        </>
      ) : (
        <EmptyState
          title={t("candidates.empty")}
          description={t("candidates.emptyDescription")}
          action={
            <Button
              nativeButton={false}
              render={<Link href="/dashboard/openings" />}
            >
              {t("openings.title")}
            </Button>
          }
        />
      )}
    </div>
  );
}

export function CandidateContactCard({ candidate }: { candidate: Candidate }) {
  const { t } = useTranslation(["intake", "dashboard"]);
  const { base, business } = useBusiness();
  const query = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await api(`${base}/candidates/${candidate.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          expected_revision: candidate.contact_revision,
          name: form.get("name") || null,
          email: form.get("email") || null,
          mobile: form.get("mobile") || null,
          linkedin_url: form.get("linkedin_url") || null,
          reason: form.get("reason"),
        }),
      });
      setEditing(false);
      toast.success(t("dashboard:candidates.contactSaved"));
      await query.invalidateQueries({ queryKey: ["recruitment"] });
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("dashboard:candidates.contact")}</CardTitle>
        {editing ? <CardDescription>{t("profileHelp")}</CardDescription> : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {editing ? (
          <form onSubmit={submit}>
            <fieldset disabled={busy}>
              <FieldGroup>
                {(["name", "email", "mobile", "linkedin_url"] as const).map(
                  (field) => (
                    <Field key={field}>
                      <FieldLabel htmlFor={`contact-${field}`}>
                        {t(field)}
                      </FieldLabel>
                      <Input
                        id={`contact-${field}`}
                        name={field}
                        type={
                          field === "email"
                            ? "email"
                            : field === "mobile"
                              ? "tel"
                              : field === "linkedin_url"
                                ? "url"
                                : "text"
                        }
                        maxLength={
                          field === "email"
                            ? 320
                            : field === "mobile"
                              ? 40
                              : field === "linkedin_url"
                                ? 500
                                : 200
                        }
                        defaultValue={
                          (field === "mobile"
                            ? (candidate.profile.phone ??
                              candidate.profile.mobile)
                            : candidate.profile[field]) ?? ""
                        }
                      />
                    </Field>
                  ),
                )}
                <Field>
                  <FieldLabel htmlFor="contact-reason">
                    {t("reason")}
                  </FieldLabel>
                  <Textarea
                    id="contact-reason"
                    name="reason"
                    required
                    minLength={5}
                    maxLength={1000}
                  />
                </Field>
                {error && <ErrorNotice error={error} />}
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={busy} loading={busy}>
                    {t("saveContacts")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      setError(null);
                      setEditing(false);
                    }}
                  >
                    {t("cancel")}
                  </Button>
                </div>
              </FieldGroup>
            </fieldset>
          </form>
        ) : (
          <>
            <CandidateContactDetails profile={candidate.profile} />
            {business?.role !== "viewer" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="self-start"
                onClick={() => setEditing(true)}
              >
                {t("editContacts")}
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function CurrentMatch({ uploadId }: { uploadId: string }) {
  const { base } = useBusiness();
  const query = useQueryClient();
  const [refresh, setRefresh] = useState(0);
  const upload = useResource<Upload>(`/cv-uploads/${uploadId}`, {
    poll: (data) => !data || isProcessing(data.status),
  });
  if (upload.error) return <ErrorNotice error={upload.error} />;
  if (!upload.data || !base) return <TableCardSkeleton />;
  return (
    <ApplicationReview
      key={upload.data.upload_id}
      base={base}
      upload={upload.data}
      refresh={refresh}
      onSaved={() => {
        setRefresh((value) => value + 1);
        void query.invalidateQueries({ queryKey: ["recruitment"] });
      }}
    />
  );
}

export { CandidateDetailPage } from "@/features/workspace/candidate-detail";
