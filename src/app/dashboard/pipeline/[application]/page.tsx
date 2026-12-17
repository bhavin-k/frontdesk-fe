import { Suspense } from "react";
import { ApplicationPage } from "@/features/ats/pipeline";
import { TableCardSkeleton } from "@/components/loading-skeletons";

export default async function Page({ params }: { params: Promise<{ application: string }> }) {
  const { application } = await params;
  return <Suspense fallback={<TableCardSkeleton />}><ApplicationPage id={application} /></Suspense>;
}
