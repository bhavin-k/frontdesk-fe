import { ScreeningMailbox } from "@/features/ats/screening-mailbox";
import { PageIntro } from "@/features/dashboard/ui";

export default async function Page({ searchParams }: {
  searchParams: Promise<{ screeningMailbox?: string; provider?: string; screeningGmail?: string }>;
}) {
  const { screeningMailbox, provider, screeningGmail } = await searchParams;
  return <div className="space-y-5">
    <PageIntro title="Integrations" description="Connect your team's recruiting email accounts." />
    <ScreeningMailbox result={screeningMailbox ?? screeningGmail} provider={provider} />
  </div>;
}
