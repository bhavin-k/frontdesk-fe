import { IntegrationsPage } from "@/features/dashboard/integrations";
import { ScreeningMailbox } from "@/features/ats/screening-mailbox";
export default async function Page({ searchParams }: {
  searchParams: Promise<{ screeningGmail?: string }>;
}) {
  const { screeningGmail } = await searchParams;
  return <div className="space-y-5"><ScreeningMailbox result={screeningGmail} /><IntegrationsPage /></div>;
}
