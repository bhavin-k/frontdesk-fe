import { Suspense } from "react";
import { Pipeline } from "@/features/ats/pipeline";
import { TableCardSkeleton } from "@/components/loading-skeletons";

export default function Page() {
  return <Suspense fallback={<TableCardSkeleton />}><Pipeline /></Suspense>;
}
