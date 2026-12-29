"use client";

import { useId, useState } from "react";
import { Archive, LoaderCircle, MoreHorizontal, RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogClose, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useBusiness } from "@/features/dashboard/business-context";
import { ErrorNotice, useResource } from "@/features/dashboard/ui";
import { api } from "@/features/recruitment/api";
import { requestCVRematch } from "./request-rematch";
import type { IntakeKind } from "./types";
import { useRefreshPhase2 } from "./workspace";

type Action = "archive" | "delete";
type Impact = {
  matches: number;
  applications: number;
  in_screening: number;
  has_screenings: boolean;
  can_delete: boolean;
};

export function DocumentActions({
  id, kind, name, revision, canRematch = false, archived = false, deleting = false, onDiscarded,
}: {
  id: string; kind: IntakeKind; name: string; revision?: string | null;
  canRematch?: boolean; archived?: boolean; deleting?: boolean;
  onDiscarded?: () => void;
}) {
  const { t } = useTranslation("dashboard");
  const { base, business } = useBusiness();
  const refresh = useRefreshPhase2();
  const [action, setAction] = useState<Action>();
  const [deleteConfirmed, setDeleteConfirmed] = useState(false);
  const confirmationId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error>();
  const path = "/phase2/archive/" + kind + "/" + id;
  const impact = useResource<Impact>(path, { enabled: Boolean(action) });
  const label = kind === "cv" ? "CV" : "job description";
  const visibleError = error ?? impact.error;
  const isDiscardingMatch = Boolean(onDiscarded);
  const isDeleting = action === "delete";
  const deleteBlocked = isDeleting && impact.data?.can_delete === false;
  const removesRelatedRecords = !!(impact.data?.matches || impact.data?.applications);
  const canSubmit = !!impact.data && (!isDeleting || (impact.data.can_delete && deleteConfirmed));

  async function restore() {
    if (!base || busy || deleting) return;
    setBusy(true);
    try {
      await api(base + path + "/restore", { method: "POST", body: "{}" });
      refresh();
      toast.success(kind === "cv" ? "CV restored" : "Job description restored", { description: name });
    } catch (cause) {
      toast.error((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function rematch() {
    if (!base || !revision || busy) return;
    setBusy(true);
    try {
      await requestCVRematch(base, revision);
      refresh();
      toast.success("Rematch queued", { description: name });
    } catch (cause) {
      toast.error((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function changeArchive() {
    if (!base || !action || busy || !canSubmit || !impact.data) return;
    setBusy(true);
    setError(undefined);
    try {
      await api(base + path, isDeleting ? {
        method: "DELETE",
        body: JSON.stringify({
          confirmed: deleteConfirmed,
          matches: impact.data.matches,
          applications: impact.data.applications,
        }),
      }
        : { method: "POST", body: "{}" });
      refresh();
      setAction(undefined);
      if (onDiscarded) {
        onDiscarded();
      } else {
        toast.success(action === "delete" ? "Permanent deletion queued" : `${label} archived`, {
          description: name,
        });
      }
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setBusy(false);
    }
  }

  function openArchiveDialog() {
    setError(undefined);
    setAction("archive");
  }

  return <>
    {isDiscardingMatch ? <Button size="sm" variant="outline" disabled={!base || busy}
      onClick={openArchiveDialog}>
      <Archive aria-hidden="true" />{t("phase2.discardMatch")}
    </Button> : <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" />}
        disabled={!base || busy || deleting}
        aria-label={`Actions for ${name}`}
      >
        {busy || deleting ? <LoaderCircle className="animate-spin" /> : <MoreHorizontal />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {archived
          ? <>
          <DropdownMenuItem onClick={() => void restore()}>
            <RotateCcw />Restore {label}
          </DropdownMenuItem>
          {business?.role === "admin" && <DropdownMenuItem variant="destructive" onClick={() => {
            setError(undefined);
            setDeleteConfirmed(false);
            setAction("delete");
          }}>
            <Trash2 />Delete permanently
          </DropdownMenuItem>}
          </>
          : <>
            {kind === "cv" && revision && <DropdownMenuItem disabled={!canRematch} onClick={() => void rematch()}>
              <RefreshCw />Rematch
            </DropdownMenuItem>}
            <DropdownMenuItem onClick={openArchiveDialog}>
              <Archive />Archive {label}
            </DropdownMenuItem>
          </>}
      </DropdownMenuContent>
    </DropdownMenu>}
    <AlertDialog open={Boolean(action)} onOpenChange={(open) => { if (!open && !busy) setAction(undefined); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {isDiscardingMatch ? t("phase2.discardMatchTitle")
              : deleteBlocked ? `This ${label} can’t be deleted` : isDeleting ? "Delete permanently?" : `Archive this ${label}?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isDiscardingMatch
              ? t("phase2.discardMatchDescription")
              : deleteBlocked
              ? impact.data?.has_screenings || impact.data?.in_screening
                ? "This document stays in Archive because it’s linked to a screening."
                : "Another document uses this file. Frontdesk keeps it in Archive."
              : isDeleting
                ? removesRelatedRecords
                  ? "This permanently removes the file, its saved details, and all linked matches and applications shown below. You can’t undo this."
                  : "This removes the uploaded file, its saved details, and previews. You can’t undo this."
                : "This removes the document from new matching and active review. Existing grades, applications, and screenings stay in Frontdesk."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-2">
          <p className="font-medium">{name}</p>
          {impact.isPending && <p role="status" className="text-muted-foreground">Checking related records…</p>}
          {impact.data && (impact.data.matches > 0 || impact.data.applications > 0) && (
            <p className="text-muted-foreground">
              {impact.data.matches} {impact.data.matches === 1 ? "match" : "matches"} and{" "}
              {impact.data.applications} {impact.data.applications === 1 ? "application" : "applications"} linked.
              {impact.data.in_screening > 0 && ` ${impact.data.in_screening} in screening.`}
            </p>
          )}
          {visibleError && <ErrorNotice error={visibleError} />}
        </div>
        {isDeleting && impact.data?.can_delete && (
          <label htmlFor={confirmationId} className="flex items-start gap-3 rounded-lg border p-3 text-sm">
            <Checkbox
              id={confirmationId}
              checked={deleteConfirmed}
              onCheckedChange={setDeleteConfirmed}
              disabled={busy}
              className="mt-0.5"
            />
            <span>I understand this document will be permanently deleted.</span>
          </label>
        )}
        <AlertDialogFooter>
          <AlertDialogClose render={<Button variant="outline" />} disabled={busy}>
            {deleteBlocked ? "Close" : "Cancel"}
          </AlertDialogClose>
          {!deleteBlocked && <Button
            variant={isDeleting ? "destructive" : "default"}
            disabled={!canSubmit}
            loading={busy} loadingLabel={isDeleting ? "Queuing deletion" : "Archiving"}
            onClick={() => void changeArchive()}
          >{isDiscardingMatch ? t("phase2.discardMatchConfirm") : isDeleting ? "Delete permanently" : "Archive"}</Button>}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </>;
}
