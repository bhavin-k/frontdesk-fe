import { Suspense } from "react";
import { CandidateDetailPage } from "@/features/dashboard/candidates";
import { CandidateCVPage } from "@/features/bulk-intake/document-page";
import { TableCardSkeleton } from "@/components/loading-skeletons";

export default async function Page({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const { id } = await params;
  if ((await searchParams).view === "uploaded") {
    return <Suspense fallback={<TableCardSkeleton />}><CandidateCVPage revision={id} /></Suspense>;
  }
  return <CandidateDetailPage id={id} />;
}
