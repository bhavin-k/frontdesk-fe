import { JobPage } from "@/features/bulk-intake/document-page";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <JobPage opening={(await params).id} />;
}
