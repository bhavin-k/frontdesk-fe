"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useBusiness } from "@/features/dashboard/business-context";
import { ErrorNotice, useResource } from "@/features/dashboard/ui";
import { api } from "@/features/recruitment/api";

type Mailbox = {
  status: "active" | "reconnect_required" | "disconnected";
  address: string | null;
  mode: "fake" | "live";
};

export function ScreeningMailbox({ result }: { result?: string }) {
  const { base, business } = useBusiness();
  const query = useResource<Mailbox>("/ats/mailbox", {
    enabled: Boolean(business?.role === "admin"),
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error>();
  if (business?.role !== "admin") return null;
  const mailbox = query.data;

  async function connect() {
    if (!base || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      const link = await api<{ authorization_url: string }>(base + "/ats/mailbox/connect", {
        method: "POST",
        body: "{}",
      });
      window.location.assign(link.authorization_url);
    } catch (cause) {
      setError(cause as Error);
      setBusy(false);
    }
  }

  return <section className="space-y-3 rounded-xl border bg-card p-5">
    <h2 className="font-semibold">Screening email</h2>
    {query.isPending && <p role="status" className="text-sm text-muted-foreground">Checking the inbox…</p>}
    {query.error && <ErrorNotice error={query.error} retry={() => void query.refetch()} />}
    {result === "connected" && <p role="status" className="text-sm text-success">Gmail connected.</p>}
    {result === "failed" && <p role="alert" className="text-sm text-destructive">
      Gmail authorization could not be completed. Try connecting again.
    </p>}
    {mailbox && <>
      <p className="text-sm text-muted-foreground">
        {mailbox.address && `${mailbox.address} · `}
        {mailbox.status === "active" ? "Connected" : mailbox.status === "reconnect_required"
          ? "Reconnect required" : "Connect an inbox to send screening invitations."}
      </p>
      {mailbox.mode === "fake" && <p className="text-sm text-muted-foreground">
        Test mode is on. Screening emails are simulated.
      </p>}
      <Button type="button" loading={busy} loadingLabel="Opening Gmail sign-in" onClick={() => void connect()}>
        {mailbox.status === "active" ? "Change Gmail inbox" :
          mailbox.status === "reconnect_required" ? "Reconnect Gmail" : "Connect Gmail"}
      </Button>
    </>}
    {error && <ErrorNotice error={error} retry={() => void connect()} />}
  </section>;
}
