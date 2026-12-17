import { Suspense } from "react";
import { OpeningDetail } from "@/features/dashboard/openings";
import { JobPage } from "@/features/bulk-intake/document-page";
import { TableCardSkeleton } from "@/components/loading-skeletons";

export default async function Page({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const { id } = await params;
  if ((await searchParams).view === "uploaded") {
    return <Suspense fallback={<TableCardSkeleton />}><JobPage opening={id} /></Suspense>;
  }
  return <OpeningDetail id={id} />;
}
