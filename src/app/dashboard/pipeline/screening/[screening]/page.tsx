import { Suspense } from "react";
import { ScreeningResult } from "@/features/ats/screening-result";
import { TableCardSkeleton } from "@/components/loading-skeletons";

export default async function Page({ params }: { params: Promise<{ screening: string }> }) {
  const { screening } = await params;
  return <Suspense fallback={<TableCardSkeleton />}><ScreeningResult id={screening} /></Suspense>;
}
