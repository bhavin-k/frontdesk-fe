import { MatchDetail } from "@/features/hr-review/phase2-match-detail";

export default async function Page({ params }: { params: Promise<{ cv: string; jd: string }> }) {
  const { cv, jd } = await params;
  return <MatchDetail cv={cv} jd={jd} />;
}
