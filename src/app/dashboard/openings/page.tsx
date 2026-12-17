import { Suspense } from "react";
import { OpeningCatalog } from "@/features/ats/catalogs";
import { TableCardSkeleton } from "@/components/loading-skeletons";

export default function Page() {
  return <Suspense fallback={<TableCardSkeleton />}><OpeningCatalog /></Suspense>;
}
