"use client";

import Link from "next/link";
import { MailWarning } from "lucide-react";
import { useBusiness } from "@/features/dashboard/business-context";
import { useResource } from "@/features/dashboard/ui";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

type Broken = { id: string; provider: "gmail" | "outlook"; address: string };
const integrationsPath = "/dashboard/settings/integrations";
const providerName = { gmail: "Gmail", outlook: "Outlook" } as const;

/** Stays on every dashboard page until each broken inbox is reconnected. */
export function MailboxReconnectBanner() {
  const { business } = useBusiness();
  // Shares the notification bell's query, so this adds no extra polling.
  const { data } = useResource<{ reconnect?: Broken[] }>("/ats/inbox", {
    poll: 15000,
    enabled: !!business && business.role !== "viewer",
  });
  const broken = data?.reconnect ?? [];
  if (!broken.length) return null;
  const admin = business?.role === "admin";
  return (
    <Alert variant="destructive" className="mb-6 flex flex-wrap items-center gap-3">
      <MailWarning className="size-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <AlertTitle>New emails are not arriving</AlertTitle>
        <AlertDescription>
          {broken.map(box => `${providerName[box.provider]} inbox ${box.address}`).join(", ")}{" "}
          {broken.length > 1 ? "need" : "needs"} reconnecting. Emails that arrive meanwhile are read after the reconnect.
          {!admin && " Ask a workspace administrator to reconnect it."}
        </AlertDescription>
      </div>
      {admin && <Button size="sm" render={<Link href={integrationsPath} />}>Reconnect</Button>}
    </Alert>
  );
}
