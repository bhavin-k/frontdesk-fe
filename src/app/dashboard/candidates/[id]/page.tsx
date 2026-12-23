import { Suspense } from "react";
import { CandidateCVPage } from "@/features/bulk-intake/document-page";
import { TableCardSkeleton } from "@/components/loading-skeletons";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Suspense fallback={<TableCardSkeleton />}><CandidateCVPage revision={id} /></Suspense>;
}
