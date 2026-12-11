import { JobPage } from "@/features/bulk-intake/document-page";

export default async function Page({ params }: { params: Promise<{ opening: string }> }) {
  const { opening } = await params;
  return <JobPage opening={opening} />;
}
