"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, PencilLine } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useBusiness } from "@/features/dashboard/business-context";
import { ErrorNotice } from "@/features/dashboard/ui";
import { api } from "@/features/recruitment/api";
import { cn } from "@/lib/utils";
import { experienceMonths, experienceYears, formatExperience } from "@/lib/locale";
import type { CVDetails, FileDetails } from "./types";
import { activeFiles } from "./document-status";
import { DocumentActions } from "./document-actions";
import { useRefreshPhase2, workspacePath } from "./workspace";

type CandidateFile = FileDetails | CVDetails;

export function missingDetails(file: CandidateFile) {
  const missing: string[] = [];
  if (!file.facts?.name) missing.push("Full name");
  if (!file.facts?.email || file.contact_needed) missing.push("Email address");
  if (!file.phone_e164) missing.push("Phone number");
  if (file.hr_details?.total_months == null && (!file.experience || file.experience.dates_incomplete)) {
    missing.push("Total work experience");
  }
  return missing;
}

export function CandidateDetailsEditor({ file, job, issues = [], onSaved, onDiscarded }: {
  file: CandidateFile;
  job?: { id: string; title: string };
  issues?: string[];
  onSaved?: (revision: string) => void;
  onDiscarded?: () => void;
}) {
  const { base } = useBusiness();
  const router = useRouter();
  const refresh = useRefreshPhase2();
  const [open, setOpen] = useState(false);
  const fieldId = useId();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error>();
  const missing = [...new Set([...missingDetails(file), ...issues])];
  const disabled = !file.revision_id || file.indexed === false || activeFiles.has(file.status ?? "") || file.status !== "ready";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!base || !file.revision_id || saving) return;
    const form = new FormData(event.currentTarget);
    const value = (field: string) => String(form.get(field) ?? "").trim();
    setSaving(true);
    setError(undefined);
    try {
      const data = await api<{ revision_id: string; status: string }>(base + "/phase2/cvs/" + file.revision_id + "/details", {
        method: "PATCH", body: JSON.stringify({ name: value("name") || null, email: value("email") || null,
          phone: value("phone") || null, total_months: experienceMonths(form.get("total")), relevant_months: experienceMonths(form.get("relevant")),
          current_city: value("city") || null, current_state: value("state") || null,
          job_revision_id: job?.id ?? null, note: value("note") }),
      });
      setOpen(false);
      refresh();
      toast.success(data.status === "matching" ? "Details saved. Matching restarted." : "Details saved.");
      if (onSaved) onSaved(data.revision_id);
      else router.replace("/dashboard/candidates/" + data.revision_id + "?view=uploaded");
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setSaving(false);
    }
  }

  return <section className={cn("space-y-3 rounded-xl border p-4", missing.length ? "border-amber-300/70 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/20" : "bg-card")}>
    <div className="flex gap-3">
      <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg", missing.length ? "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200" : "bg-muted text-muted-foreground")}>
        {missing.length ? <CircleAlert size={17} aria-hidden="true" /> : <PencilLine size={17} aria-hidden="true" />}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold">{missing.length ? "Missing details" : "Recruiter-confirmed details"}</h2>
        {missing.length ? <ul className="mt-2 space-y-1 text-sm text-amber-950 dark:text-amber-100">
          {missing.map((item) => <li key={item} className="flex items-start gap-2"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-amber-500" />{item}</li>)}
        </ul> : <p className="mt-1 text-sm text-muted-foreground">Add any extra information you know about this candidate.</p>}
        {file.hr_details?.note && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">{file.hr_details.note}</p>}
        {file.hr_details?.total_months != null && <p className="mt-2 text-sm font-medium">HR-confirmed experience · {formatExperience(file.hr_details.total_months)}</p>}
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" disabled={disabled} onClick={() => { setError(undefined); setOpen(true); }}>
        <PencilLine size={15} /> Add details
      </Button>
      {missing.length > 0 && file.id && <DocumentActions id={file.id} kind="cv" name={file.facts?.name || "CV"}
        onDiscarded={() => {
          toast.success("CV moved to Archive", { action: { label: "View archive", onClick: () => router.push(workspacePath + "/archive") } });
          if (onDiscarded) onDiscarded();
          else router.replace(workspacePath + "/archive");
        }} />}
    </div>
    <Dialog open={open} onOpenChange={next => { if (!saving) setOpen(next); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto" showCloseButton={!saving}>
        <DialogHeader><DialogTitle>Add known candidate details</DialogTitle>
          <DialogDescription>Fill only information you know. Frontdesk will use it for matching and retain the original CV.</DialogDescription>
        </DialogHeader>
        <form onSubmit={event => void save(event)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label htmlFor={fieldId + "-name"} className="grid gap-1.5 font-medium">Full name<Input id={fieldId + "-name"} name="name" defaultValue={file.facts?.name ?? ""} maxLength={200} readOnly={Boolean(file.facts?.name)} /></label>
            <label htmlFor={fieldId + "-email"} className="grid gap-1.5 font-medium">Email address<Input id={fieldId + "-email"} name="email" type="email" defaultValue={file.facts?.email ?? ""} readOnly={Boolean(file.facts?.email && !file.contact_needed)} /></label>
            <label htmlFor={fieldId + "-phone"} className="grid gap-1.5 font-medium">Phone number<Input id={fieldId + "-phone"} name="phone" type="tel" placeholder="+91…" defaultValue={file.phone_e164 ?? ""} /></label>
            <label htmlFor={fieldId + "-city"} className="grid gap-1.5 font-medium">Current city<Input id={fieldId + "-city"} name="city" maxLength={160} defaultValue={file.city ?? file.hr_details?.current_city ?? file.facts?.current_city ?? ""} /></label>
            <label htmlFor={fieldId + "-state"} className="grid gap-1.5 font-medium">Current state<Input id={fieldId + "-state"} name="state" maxLength={160} defaultValue={file.state ?? file.hr_details?.current_state ?? file.facts?.current_state ?? ""} /></label>
            <label htmlFor={fieldId + "-total"} className="grid gap-1.5 font-medium">Total experience (years)<Input id={fieldId + "-total"} name="total" type="number" min={0} max={80} step="any" placeholder="e.g. 2 or 2.5" defaultValue={experienceYears(file.hr_details?.total_months)} /></label>
            {job && <label htmlFor={fieldId + "-relevant"} className="grid gap-1.5 font-medium sm:col-span-2">Relevant experience for {job.title} (years)
              <Input id={fieldId + "-relevant"} name="relevant" type="number" min={0} max={80} step="any" placeholder="e.g. 2 or 2.5" defaultValue={experienceYears(file.hr_details?.relevant_months?.[job.id])} />
            </label>}
          </div>
          <label htmlFor={fieldId + "-note"} className="grid gap-1.5 font-medium">Other confirmed details
            <Textarea id={fieldId + "-note"} name="note" rows={4} maxLength={4000} placeholder="Describe work responsibilities, projects or any missing factual detail…" defaultValue={file.hr_details?.note ?? ""} />
          </label>
          {error && <ErrorNotice error={error} />}
          <DialogFooter><Button type="button" variant="outline" disabled={saving} onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Save & match again</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </section>;
}
