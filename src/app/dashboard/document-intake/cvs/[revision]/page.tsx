import { CandidateCVPage } from "@/features/bulk-intake/document-page";

export default async function Page({ params }: { params: Promise<{ revision: string }> }) {
  const { revision } = await params;
  return <CandidateCVPage revision={revision} />;
}
