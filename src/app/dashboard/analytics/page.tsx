import { Suspense } from "react";
import { TableCardSkeleton } from "@/components/loading-skeletons";
import { HiringInsights } from "@/features/ats/insights";

export default function Page() { return <Suspense fallback={<TableCardSkeleton />}><HiringInsights /></Suspense>; }
