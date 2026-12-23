"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogClose, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useBusiness } from "@/features/dashboard/business-context";
import { ErrorNotice } from "@/features/dashboard/ui";
import { api } from "@/features/recruitment/api";
import type { JobDetails } from "./types";
import { useRefreshPhase2 } from "./workspace";

export function OpeningStatusAction({ job }: { job: JobDetails }) {
  const { base, business } = useBusiness();
  const refresh = useRefreshPhase2();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error>();
  const closing = job.opening_status === "open";
  if (!base || !business || business.role === "viewer" || !["open", "closed"].includes(job.opening_status)) return null;
  const label = closing ? "Close opening" : "Reopen opening";

  async function submit() {
    if (!base || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      await api(`${base}/phase2/jds/${job.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ revision_id: job.revision_id, status: closing ? "closed" : "open" }),
      });
      refresh();
      refresh("/ats");
      setConfirm(false);
      toast.success(closing ? "Opening closed" : "Opening reopened", { description: job.title });
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error("Could not change the opening status."));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <Button variant="outline" onClick={() => { setError(undefined); setConfirm(true); }}>{label}</Button>
    <AlertDialog open={confirm} onOpenChange={(open) => { if (!busy) setConfirm(open); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{label}?</AlertDialogTitle>
          <AlertDialogDescription>{closing
            ? "New matching and screening invitations for this opening will stop. Existing application history stays available."
            : "This opening will be available for matching again, including eligible CVs received while it was closed."}</AlertDialogDescription>
        </AlertDialogHeader>
        <p className="text-sm font-medium">{job.title}</p>
        {error && <ErrorNotice error={error} />}
        <AlertDialogFooter>
          <AlertDialogClose render={<Button variant="outline" />} disabled={busy}>Cancel</AlertDialogClose>
          <Button loading={busy} disabled={busy} onClick={() => void submit()}>{label}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </>;
}
