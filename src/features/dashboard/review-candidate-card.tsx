"use client";
import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApplicationReview } from "@/features/recruitment/application-review";
import type { Upload } from "@/features/recruitment/types";
import { useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "./business-context";
import { ErrorNotice, StatusBadge, useResource } from "./ui";
import { CandidateAvatar } from "./latest-candidates";

export type ReviewQueueApplication = {
  id: string;
  candidate_id: string;
  name: string | null;
  upload_id: string | null;
  status: string;
  // Card fields computed by the review queue endpoint, so cards make no requests of their own.
  summary: {
    opening_title: string | null;
    score: number | null;
    recommendation: string | null;
    reason: string | null;
  } | null;
};

export function ReviewCandidateCard({
  application,
}: {
  application: ReviewQueueApplication;
}) {
  const { t } = useTranslation("dashboard");
  const summary = application.summary;
  const score = summary?.score ?? null;
  const [decision, setDecision] = useState<"shortlist" | "reject" | null>(null);
  return (
    <article className="flex flex-wrap items-center gap-4 rounded-2xl border bg-card px-5 py-5">
      <CandidateAvatar name={application.name ?? "?"} />
      <div className="min-w-0 flex-1 basis-64">
        <p className="text-sm">
          <span className="font-semibold">
            {application.name ?? t("candidates.unknown")}
          </span>
          {summary?.opening_title && (
            <span className="ml-2 text-muted-foreground">
              {summary.opening_title}
            </span>
          )}
        </p>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          {summary?.reason}
        </p>
      </div>
      <div className="flex min-w-40 flex-col items-start gap-1">
        <StatusBadge value={summary?.recommendation ?? application.status} />
        <span className="text-sm font-semibold">
          {score == null
            ? t("candidates.noScore")
            : `${t("candidates.score")} ${score}/100`}
        </span>
      </div>
      {application.upload_id && (
        <div className="flex items-center gap-2">
          <Button onClick={() => setDecision("shortlist")}>
            {t("design.shortlist")}
          </Button>
          <Button variant="outline" onClick={() => setDecision("reject")}>
            {t("design.reject")}
          </Button>
          <Button
            nativeButton={false}
            variant="outline"
            size="icon"
            aria-label={t("review.view")}
            render={
              <Link href={`/dashboard/review/${application.upload_id}`} />
            }
          >
            <ChevronRight />
          </Button>
        </div>
      )}
      <Dialog
        open={!!decision}
        onOpenChange={(open) => {
          if (!open) setDecision(null);
        }}
      >
        <DialogContent className="frontdesk-dashboard max-h-[90svh] overflow-y-auto sm:max-w-6xl">
          <DialogHeader>
            <DialogTitle>
              {t("review.view")} · {application.name ?? t("candidates.unknown")}
            </DialogTitle>
          </DialogHeader>
          {decision && application.upload_id && (
            <QueueDecision
              uploadId={application.upload_id}
              decision={decision}
            />
          )}
        </DialogContent>
      </Dialog>
    </article>
  );
}

function QueueDecision({
  uploadId,
  decision,
}: {
  uploadId: string;
  decision: "shortlist" | "reject";
}) {
  const { base } = useBusiness();
  const query = useQueryClient();
  const upload = useResource<Upload>(`/cv-uploads/${uploadId}`);
  const [refresh, setRefresh] = useState(0);
  if (upload.error) return <ErrorNotice error={upload.error} />;
  return (
    upload.data &&
    base && (
      <ApplicationReview
        base={base}
        upload={upload.data}
        refresh={refresh}
        initialDecision={decision}
        onSaved={() => {
          setRefresh((value) => value + 1);
          void query.invalidateQueries({ queryKey: ["recruitment"] });
        }}
      />
    )
  );
}
