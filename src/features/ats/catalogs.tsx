"use client";

import { useSearchParams } from "next/navigation";
import { CatalogPage } from "@/features/bulk-intake/catalogs";
import { MatchQueuePage } from "@/features/hr-review/phase2-match-queue";
import { ScreeningCatalog } from "./screening-catalog";

export function OpeningCatalog() {
  return <CatalogPage kind="jd" />;
}

export function HiringReview() {
  if (useSearchParams().get("view") === "screenings") return <ScreeningCatalog />;
  return <MatchQueuePage />;
}
