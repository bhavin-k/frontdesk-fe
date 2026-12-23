import { Suspense } from "react";
import { ScreeningCatalog } from "@/features/ats/screening-catalog";
import { TableCardSkeleton } from "@/components/loading-skeletons";

export default function Page() {
  return <Suspense fallback={<TableCardSkeleton />}><ScreeningCatalog /></Suspense>;
}
