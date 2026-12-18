import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { DocumentActions } from "@/features/bulk-intake/document-actions";
import { EvidenceLink } from "@/features/bulk-intake/evidence-viewer";
import { withReturn } from "@/features/bulk-intake/list-controls";
import { requestCVRematch } from "@/features/bulk-intake/request-rematch";
import type { Citation } from "@/features/bulk-intake/types";
import { matchQueue, useRefreshPhase2, workspacePath } from "@/features/bulk-intake/workspace";
import { useBusiness } from "@/features/dashboard/business-context";
import { ErrorNotice } from "@/features/dashboard/ui";

type Excerpt = { quote: string; page: number | null };

export type EvidenceReview = {
  experience_checks: {
    kind: "total" | "relevant";
    documented_months: number;
    required_months: number;
    accepted_months: number;
    requirement: Excerpt | null;
  }[];
  date_excerpts: Excerpt[];
  cv_role_excerpt: Excerpt | null;
  jd_role_excerpt: Excerpt | null;
  jd_page_count: number;
};

export type EvidenceDocument = "CV" | "JD";

type Props = {
  cv: string;
  cvFile: string | null;
  jd: string;
  opening?: string;
  name: string;
  active: boolean;
  canRecheck: boolean;
  matching: boolean;
  unclearExperience: boolean;
  unclearRole: boolean;
  roleReason?: string;
  evidence?: EvidenceReview;
  onSelect: (document: EvidenceDocument, citation: Citation) => void;
};

const sourceLink = buttonVariants({ size: "sm", variant: "outline" });

export function EvidenceReviewActions({
  cv, cvFile, jd, opening, name, active, canRecheck, matching, unclearExperience, unclearRole,
  roleReason, evidence, onSelect,
}: Props): React.JSX.Element {
  const { t } = useTranslation("dashboard");
  const { base } = useBusiness();
  const router = useRouter();
  const refresh = useRefreshPhase2();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error>();
  const returnTo = workspacePath + "/matches/" + cv + "/" + jd;
  const checks = evidence?.experience_checks ?? [];
  const requirements = new Map<string, Excerpt>();
  for (const { requirement } of checks) {
    if (requirement) requirements.set(requirement.quote, requirement);
  }

  function excerpt(source: Excerpt, kind: EvidenceDocument) {
    const { page, quote } = source;
    if (page === null) return <blockquote className="rounded-lg border bg-muted/25 p-3 text-sm">
      <p className="font-medium">{t("phase2.evidencePublishedRequirement")}</p>
      <p className="mt-1 break-words text-muted-foreground">{quote}</p>
    </blockquote>;
    const citation = { page, quote };
    return <EvidenceLink citation={citation} label={kind} onSelect={() => onSelect(kind, citation)} />;
  }

  async function recheck() {
    if (!base || !canRecheck || matching || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      await requestCVRematch(base, cv);
      refresh();
      toast.success(t("phase2.evidenceRecheckQueued"), { description: name });
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error(t("phase2.evidenceRecheckFailed")));
    } finally {
      setBusy(false);
    }
  }

  function onDiscarded() {
    toast.success(t("phase2.discardMatchSuccess"), {
      description: name,
      action: { label: t("phase2.discardMatchViewArchive"), onClick: () => router.push(workspacePath + "/archive") },
    });
    router.replace(matchQueue(undefined, undefined, "uncertain"));
  }

  return <section className="min-w-0 space-y-3 rounded-xl border bg-card p-5">
    <h2 className="font-semibold">{t("phase2.evidenceWhyInReview")}</h2>
    {unclearExperience && <div className="space-y-3">
      <p className="text-sm">{t("phase2.evidenceCheckDates")}</p>
      {checks.length > 0 && <ul className="space-y-2">
        {checks.map((check) => <li key={check.kind} className="rounded-lg border p-3 text-sm">
          <p className="font-medium">{t(check.kind === "relevant" ? "phase2.evidenceRelevant" : "phase2.evidenceTotal")}</p>
          <p className="mt-1 tabular-nums text-muted-foreground">
            {t("phase2.evidenceExperienceAmounts", {
              documented: check.documented_months, required: check.required_months, accepted: check.accepted_months,
            })}
          </p>
        </li>)}
      </ul>}
      {requirements.size > 0 && <div className="space-y-2">
        <h3 className="text-sm font-medium">{t("phase2.evidenceJDRequirement")}</h3>
        {[...requirements.values()].map((source) => <div key={source.quote}>{excerpt(source, "JD")}</div>)}
      </div>}
      {checks.length > 0 && requirements.size === 0 && <p className="text-sm text-muted-foreground">
        {t("phase2.evidenceRequirementExcerptMissing")}
      </p>}
      {!!evidence?.date_excerpts.length && <div className="space-y-2">
        <h3 className="text-sm font-medium">{t("phase2.evidenceDatesToCheck")}</h3>
        {evidence.date_excerpts.map((source) => <div key={source.page + ":" + source.quote}>{excerpt(source, "CV")}</div>)}
      </div>}
    </div>}
    {unclearRole && <div className="space-y-2">
      <h3 className="text-sm font-medium">{t("phase2.evidenceCheckRole")}</h3>
      {roleReason && <p className="text-sm text-muted-foreground">{roleReason}</p>}
      {evidence?.cv_role_excerpt && excerpt(evidence.cv_role_excerpt, "CV")}
      {evidence?.jd_role_excerpt && excerpt(evidence.jd_role_excerpt, "JD")}
    </div>}
    {!unclearExperience && !unclearRole && <p className="text-sm text-muted-foreground">{t("phase2.evidenceReviewHint")}</p>}
    <div className="flex flex-wrap gap-2">
      <Link className={sourceLink} href={withReturn(workspacePath + "/cvs/" + cv, returnTo)}>
        {t("phase2.evidenceOpenCV")}
      </Link>
      {opening && <Link className={sourceLink} href={withReturn(workspacePath + "/jds/" + opening, returnTo)}>
        {t("phase2.evidenceOpenJD")}
      </Link>}
      {active && <Button size="sm" disabled={!base || !canRecheck || matching} loading={busy}
        loadingLabel={t("phase2.evidenceRecheckLoading")} onClick={() => void recheck()}>
        {matching ? t("phase2.evidenceRecheckRunning") : t("phase2.evidenceRecheck")}
      </Button>}
      {active && cvFile && <DocumentActions id={cvFile} kind="cv" name={name} onDiscarded={onDiscarded} />}
    </div>
    {error && <ErrorNotice error={error} />}
  </section>;
}
