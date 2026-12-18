import { JobPage } from "@/features/bulk-intake/document-page";
import { JobWorkspace } from "@/features/workspace/job-workspace";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const { id } = await params;
  if ((await searchParams).view === "existing") return <JobWorkspace id={id} />;
  return <JobPage opening={id} />;
}
