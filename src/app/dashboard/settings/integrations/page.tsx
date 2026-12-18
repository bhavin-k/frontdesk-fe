import { ScreeningMailbox } from "@/features/ats/screening-mailbox";
import { PageIntro } from "@/features/dashboard/ui";

export default async function Page({ searchParams }: {
  searchParams: Promise<{ screeningGmail?: string }>;
}) {
  const { screeningGmail } = await searchParams;
  return <div className="space-y-5">
    <PageIntro title="Integrations" description="Connect the Gmail inbox your team uses for screening." />
    <ScreeningMailbox result={screeningGmail} />
  </div>;
}
