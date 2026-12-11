import { CatalogPage } from "@/features/bulk-intake/catalogs";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string }>;
}) {
  const { kind } = await searchParams;
  return <CatalogPage key={kind === "jd" ? "jd" : "cv"} kind={kind === "jd" ? "jd" : "cv"} archived />;
}
