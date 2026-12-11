import { IntakeFilePage } from "@/features/bulk-intake/document-page";

export default async function Page({ params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  return <IntakeFilePage id={file} />;
}
