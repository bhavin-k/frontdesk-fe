import { Suspense } from "react";
import { CatalogPage } from "@/features/bulk-intake/catalogs";
import { TableCardSkeleton } from "@/components/loading-skeletons";

export default function Page() {
  return <Suspense fallback={<TableCardSkeleton />}><CatalogPage kind="cv" /></Suspense>;
}
