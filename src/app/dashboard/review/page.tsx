import { Suspense } from "react";
import { HiringReview } from "@/features/ats/catalogs";
import { TableCardSkeleton } from "@/components/loading-skeletons";

export default function Page() {
  return <Suspense fallback={<TableCardSkeleton />}><HiringReview /></Suspense>;
}
