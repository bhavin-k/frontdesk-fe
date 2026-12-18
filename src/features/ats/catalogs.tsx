"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { CatalogPage } from "@/features/bulk-intake/catalogs";
import { MatchQueuePage } from "@/features/hr-review/phase2-match-queue";
import { ReviewQueuePage } from "@/features/dashboard/review";
import { OpeningsPage } from "@/features/dashboard/openings";
import { useBusiness } from "@/features/dashboard/business-context";
import { useSearchParams } from "next/navigation";
import { Pipeline } from "./pipeline";

const nav = "flex flex-wrap items-center gap-4 text-sm font-medium text-primary [&_a]:hover:underline";

export function OpeningCatalog() {
  const { t } = useTranslation("dashboard");
  const params = useSearchParams();
  const { business } = useBusiness();
  if (params.get("view") === "existing" || business?.role === "viewer") return <div className="space-y-4">
    {business?.role !== "viewer" && <nav aria-label="Opening actions" className={nav}>
      <Link href="/dashboard/openings">{t("openings.backToOpenings")}</Link>
    </nav>}
    <OpeningsPage />
  </div>;
  return <div className="space-y-4">
    <nav aria-label="Opening actions" className={nav}>
      <Link href="/dashboard/openings?view=existing">{t("openings.earlierOpenings")}</Link>
    </nav>
    <CatalogPage kind="jd" />
  </div>;
}

export function HiringReview() {
  const view = useSearchParams().get("view");
  const { business } = useBusiness();
  if (view === "existing" || business?.role === "viewer") return <div className="space-y-4">
    {business?.role !== "viewer" && <Link className="text-sm font-medium text-primary hover:underline" href="/dashboard/review">View CV matches</Link>}
    <ReviewQueuePage />
  </div>;
  if (view === "screenings") return <div className="space-y-4">
    <nav className={nav} aria-label="Review tabs">
      <Link href="/dashboard/review">CV matches</Link>
      <Link href="/dashboard/review?mode=uncertain">Missing details</Link>
      <Link href="/dashboard/review?mode=history">History</Link>
    </nav>
    <Pipeline screeningReview />
  </div>;
  return <MatchQueuePage unified />;
}

export function CandidateCatalog({ children }: { children: ReactNode }) {
  const view = useSearchParams().get("view");
  const { business } = useBusiness();
  if (view === "existing" || business?.role === "viewer") return <div className="space-y-4">
    {business?.role !== "viewer" && <Link className="text-sm font-medium text-primary hover:underline" href="/dashboard/candidates">View uploaded candidates</Link>}
    {children}
  </div>;
  return <div className="space-y-4">
    <nav className={nav} aria-label="Candidate views">
      <Link href="/dashboard/candidates?view=existing">Earlier candidates</Link>
      <Link href="/dashboard/talent-pools">Talent pools</Link>
    </nav>
    <CatalogPage kind="cv" />
  </div>;
}
