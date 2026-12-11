import { BatchPage } from "@/features/bulk-intake/batch-page";

export default async function Page({ params }: { params: Promise<{ batch: string }> }) {
  const { batch } = await params;
  return <BatchPage batchId={batch} />;
}
