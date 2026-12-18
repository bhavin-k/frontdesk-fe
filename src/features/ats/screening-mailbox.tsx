"use client";

import { useState } from "react";
import { Unplug } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useBusiness } from "@/features/dashboard/business-context";
import { ErrorNotice, useResource } from "@/features/dashboard/ui";
import { api } from "@/features/recruitment/api";

type Provider = "gmail" | "outlook";
type Mailbox = {
  id: string;
  provider: Provider;
  status: "active" | "reconnect_required";
  address: string;
  is_primary: boolean;
  is_shared: boolean;
};

type MailboxStatus = { mailboxes: Mailbox[]; mode: "fake" | "live"; shared_outlook_available: boolean };
const providers: Record<Provider, string> = { gmail: "Gmail", outlook: "Outlook" };

export function ScreeningMailbox({ result, provider }: { result?: string; provider?: string }) {
  const { base, business } = useBusiness();
  const query = useResource<MailboxStatus>("/ats/mailbox", {
    enabled: Boolean(business?.role === "admin"),
  });
  const [busy, setBusy] = useState<string>();
  const [sharedAddress, setSharedAddress] = useState("");
  const [disconnecting, setDisconnecting] = useState<Mailbox>();
  const [error, setError] = useState<Error>();
  if (business?.role !== "admin") return null;
  const selectedProvider = provider === "outlook" ? "Outlook" : "Gmail";

  async function connect(kind: Provider, shared?: string) {
    if (!base || busy) return;
    setBusy(shared ? "shared" : kind);
    setError(undefined);
    try {
      const link = await api<{ authorization_url: string }>(base + "/ats/mailbox/connect", {
        method: "POST",
        body: JSON.stringify({ provider: kind, shared_address: shared || null }),
      });
      window.location.assign(link.authorization_url);
    } catch (cause) {
      setError(cause as Error);
      setBusy(undefined);
    }
  }

  async function setPrimary(mailbox: Mailbox) {
    if (!base || busy) return;
    setBusy(mailbox.id);
    setError(undefined);
    try {
      await api(base + "/ats/mailbox/primary", {
        method: "POST",
        body: JSON.stringify({ mailbox_id: mailbox.id }),
      });
      await query.refetch();
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setBusy(undefined);
    }
  }

  async function disconnect() {
    if (!base || !disconnecting || busy) return;
    setBusy(disconnecting.id);
    setError(undefined);
    try {
      const result = await api<{ provider_disconnected: boolean }>(base + "/ats/mailbox/disconnect", {
        method: "POST", body: JSON.stringify({ mailbox_id: disconnecting.id }),
      });
      setDisconnecting(undefined);
      await query.refetch();
      if (result.provider_disconnected) toast.success("Mailbox disconnected");
      else toast.warning("Mailbox disconnected from Frontdesk. Composio access could not be removed.");
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setBusy(undefined);
    }
  }

  return <section className="space-y-4 rounded-xl border bg-card p-5">
    <div>
      <h2 className="font-semibold">Screening email</h2>
      <p className="mt-1 text-sm text-muted-foreground">Both inboxes can receive candidate replies. Choose the sender for new screening invitations.</p>
    </div>
    {query.isPending && <p role="status" className="text-sm text-muted-foreground">Checking inboxes…</p>}
    {query.error && <ErrorNotice error={query.error} retry={() => void query.refetch()} />}
    {result === "connected" && <p role="status" className="text-sm text-success">{selectedProvider} connected.</p>}
    {result === "failed" && <p role="alert" className="text-sm text-destructive">
      {selectedProvider} authorization could not be completed. Try connecting again.
    </p>}
    {query.data?.mode === "fake" && <p className="text-sm text-muted-foreground">
      Test mode is on. Screening emails are simulated.
    </p>}
    {query.data && <div className="grid gap-4 md:grid-cols-2">
      {(Object.keys(providers) as Provider[]).map(kind => {
        const accounts = query.data!.mailboxes.filter(mailbox => mailbox.provider === kind);
        return <div key={kind} className="space-y-3 rounded-lg border p-4">
          <h3 className="font-medium">{providers[kind]}</h3>
          {accounts.length === 0 && <p className="text-sm text-muted-foreground">No inbox connected.</p>}
          {accounts.map(mailbox => <div key={mailbox.id} className="space-y-2 rounded-md bg-muted/40 p-3">
            <p className="break-all text-sm font-medium">{mailbox.address}</p>
            {mailbox.is_shared && <p className="text-xs text-muted-foreground">Shared mailbox</p>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={mailbox.status === "active" ? "text-sm text-success" : "text-sm text-destructive"}>
                {mailbox.status === "active" ? "Connected" : "Reconnect required"}
              </span>
              {mailbox.status === "active" && (mailbox.is_primary
                ? <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">Default sender</span>
                : <Button type="button" variant="outline" size="sm" disabled={Boolean(busy)}
                    loading={busy === mailbox.id} onClick={() => void setPrimary(mailbox)}>Set as default</Button>)}
            </div>
            <Button type="button" size="xs" variant="ghost" className="text-muted-foreground hover:text-destructive"
              disabled={Boolean(busy)} onClick={() => { setError(undefined); setDisconnecting(mailbox); }}><Unplug size={13} /> Disconnect</Button>
          </div>)}
          <Button type="button" variant={accounts.length ? "outline" : "default"} disabled={Boolean(busy)}
            loading={busy === kind} loadingLabel={`Opening ${providers[kind]} sign-in`} onClick={() => void connect(kind)}>
            {accounts.length ? `Reconnect or add ${providers[kind]}` : `Connect ${providers[kind]}`}
          </Button>
          {kind === "outlook" && query.data?.shared_outlook_available &&
            <form className="space-y-2 border-t pt-3" onSubmit={event => {
              event.preventDefault();
              void connect("outlook", sharedAddress);
            }}>
              <label htmlFor="shared-outlook-address" className="block text-sm font-medium">Shared mailbox address</label>
              <input id="shared-outlook-address" type="email" required value={sharedAddress}
                onChange={event => setSharedAddress(event.target.value)}
                placeholder="recruitment@company.com" className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
              <Button type="submit" variant="outline" disabled={Boolean(busy)}
                loading={busy === "shared"}>Connect shared mailbox</Button>
            </form>}
        </div>;
      })}
    </div>}
    {error && !disconnecting && <ErrorNotice error={error} retry={() => { setError(undefined); void query.refetch(); }} />}
    <AlertDialog open={Boolean(disconnecting)} onOpenChange={open => { if (!open && !busy) setDisconnecting(undefined); }}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>Disconnect this mailbox?</AlertDialogTitle>
          <AlertDialogDescription>Frontdesk will stop sending and receiving emails through {disconnecting?.address}. Existing conversations will stay available, and pending emails will wait for the mailbox to reconnect.</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <ErrorNotice error={error} />}
        <AlertDialogFooter><AlertDialogClose render={<Button variant="outline" />} disabled={Boolean(busy)}>Cancel</AlertDialogClose>
          <Button variant="destructive" loading={Boolean(busy)} onClick={() => void disconnect()}>Disconnect</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}
