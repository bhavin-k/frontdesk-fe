import { ScreeningMailbox } from "@/features/ats/screening-mailbox";
import { IntegrationsCatalog } from "@/features/dashboard/integrations-catalog";
import { PageIntro } from "@/features/dashboard/ui";

export default async function Page({ searchParams }: {
  searchParams: Promise<{ screeningMailbox?: string; provider?: string; screeningGmail?: string }>;
}) {
  const { screeningMailbox, provider, screeningGmail } = await searchParams;
  return <div className="space-y-5">
    <PageIntro title="Integrations" description="Connect the tools your team already uses. Gmail is available now. Outlook is next." />
    <IntegrationsCatalog />
    <ScreeningMailbox result={screeningMailbox ?? screeningGmail} provider={provider} />
  </div>;
}
