"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ConfirmActionDialog } from "@/components/confirm-action-dialog";
import { Button } from "@/components/ui/button";
import { useBusiness } from "@/features/dashboard/business-context";
import { api, ApiError } from "@/features/recruitment/api";

/** HR records a consent withdrawal the candidate sent another way, such as by email or phone. */
export function WithdrawConsent({ screening, onWithdrawn }: { screening: string; onWithdrawn: () => unknown }) {
  const { base, business } = useBusiness();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  if (!base || business?.role === "viewer") return null;

  async function withdraw() {
    setPending(true);
    try {
      await api(base + "/ats/screenings/" + screening + "/withdraw-consent", { method: "POST", body: "{}" });
      toast.success("Consent withdrawn. The call recording and transcript were deleted.");
      await onWithdrawn();
    } catch (cause) {
      toast.error(cause instanceof ApiError && cause.code === "ACTIVE_CALL"
        ? "A call is in progress. Withdraw consent after it ends."
        : (cause as Error).message);
    } finally {
      setPending(false);
    }
  }

  return <>
    <Button variant="outline" onClick={() => setOpen(true)}>Withdraw consent</Button>
    <ConfirmActionDialog open={open} onOpenChange={setOpen} pending={pending}
      title="Withdraw the candidate's call consent?"
      description="Use this when the candidate withdrew consent by email or phone. The call recording, transcript and quoted answers are deleted and any booked call is cancelled. This cannot be undone."
      cancelLabel="Keep call data" confirmLabel="Withdraw and delete" confirmVariant="destructive" onConfirm={withdraw} />
  </>;
}
