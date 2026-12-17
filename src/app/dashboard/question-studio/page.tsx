import { Suspense } from "react";
import { ScreeningQuestions } from "@/features/ats/questions";
import { TableCardSkeleton } from "@/components/loading-skeletons";

export default function Page() {
  return <Suspense fallback={<TableCardSkeleton />}><ScreeningQuestions /></Suspense>;
}
