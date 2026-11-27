import { PublicJobApplication } from "@/features/careers/public-careers";
export const metadata = {
  title: "Apply for a role",
  robots: { index: true, follow: true },
};
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PublicJobApplication id={id} />;
}
