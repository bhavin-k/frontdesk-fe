"use client";

import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useBusiness } from "@/features/dashboard/business-context";
import { ErrorNotice } from "@/features/dashboard/ui";
import { api } from "@/features/recruitment/api";
import { withReturn } from "./list-controls";
import { useRefreshPhase2, workspacePath } from "./workspace";
import type { FileDetails, JobDetails } from "./types";

const field = "mt-1.5 w-full border-border bg-background";
const area = field + " rounded-md border px-3 py-2 text-sm";
const section = "space-y-4 rounded-xl border bg-card p-5";

const identityChoices = [
  { value: "keep_existing", label: "Keep the existing email", hint: (existing: string, sender: string) => `Attach this CV to the candidate at ${existing}. ${sender} is saved as another address.` },
  { value: "switch_to_sender", label: "Switch to the sender's email", hint: (existing: string, sender: string) => `Use ${sender} as the primary contact instead of ${existing}. It must be verified again.` },
  { value: "new_candidate", label: "Create a new candidate", hint: (_existing: string, sender: string) => `Treat this CV as a different person contacted at ${sender}.` },
] as const;

export function IdentityForm({ file }: {
  file: Pick<FileDetails, "facts" | "batch_id" | "sender_email" | "matched_email" | "email_source"> & { id: string | null };
}) {
  const { base } = useBusiness();
  const router = useRouter();
  const refresh = useRefreshPhase2();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error>();
  const senderEmail = file.sender_email ?? file.email_source?.sender;
  const sender = senderEmail ?? "the sender's address";
  const existing = file.matched_email ?? "the existing candidate";

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!base || !file.id || busy) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name")).trim();
    const decision = String(form.get("decision") ?? "");
    if (!name || !decision) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await api<{ revision_id: string }>(base + "/phase2/files/" + file.id + "/identity", {
        method: "PATCH", body: JSON.stringify({ name, decision }),
      });
      refresh();
      toast.success("Matching queued");
      router.replace(withReturn(workspacePath + "/cvs/" + result.revision_id,
        file.batch_id ? workspacePath + "/" + file.batch_id : workspacePath + "/cvs"));
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setBusy(false);
    }
  }

  return <form className={section} onSubmit={(event) => void submit(event)}>
    <h2 className="font-semibold">Confirm candidate identity</h2>
    <dl className="grid gap-4 text-sm sm:grid-cols-2">
      <div><dt className="text-xs font-medium text-muted-foreground">Existing candidate email</dt><dd className="mt-1 break-all">{file.matched_email ?? "Not matched"}</dd></div>
      <div><dt className="text-xs font-medium text-muted-foreground">Sender email</dt><dd className="mt-1 break-all">{senderEmail ?? "Unknown"}</dd></div>
    </dl>
    <label htmlFor="phase2-candidate-name" className="block text-sm font-medium">Full name
      <Input id="phase2-candidate-name" className={field} name="name" required maxLength={200} defaultValue={file.facts?.name ?? ""} />
    </label>
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">Which email should Frontdesk use?</legend>
      {identityChoices.map((choice) => <label key={choice.value} className="flex gap-3 rounded-lg border p-3 text-sm has-checked:border-primary">
        <input type="radio" name="decision" value={choice.value} required className="mt-1" />
        <span className="font-medium">{choice.label}<span className="block font-normal text-muted-foreground">{choice.hint(existing, sender)}</span></span>
      </label>)}
    </fieldset>
    {error && <ErrorNotice error={error} />}
    <Button type="submit" className="min-w-56" loading={busy} loadingLabel="Confirming candidate identity">
      Confirm and start matching
    </Button>
  </form>;
}

export function JDForm({ job, indexing, reload }: {
  job: JobDetails; indexing: boolean; reload: () => Promise<unknown>;
}) {
  const { base } = useBusiness();
  const refresh = useRefreshPhase2();
  const [pendingAction, setPendingAction] = useState<"save" | "publish">();
  const busy = pendingAction !== undefined;
  const [error, setError] = useState<Error>();
  // The last draft this form saved, used until a reload shows it, so a retry after a failed publish
  // or reload builds on the new revision instead of the stale job.
  const [saved, setSaved] = useState<{ revision: string; facts: JobDetails["facts"]; additional: string }>();
  const facts = job.facts;
  const latest = saved && saved.revision !== job.revision_id
    ? saved : { revision: job.revision_id, facts, additional: job.additional_details ?? "" };

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!base || busy || indexing) return;
    const publish = event.nativeEvent.submitter?.getAttribute("value") === "publish";
    const form = new FormData(event.currentTarget);
    const values = {
      ...latest.facts, title: String(form.get("title")).trim(), summary: String(form.get("summary")).trim(),
      required: lines(form, "required"), preferred: lines(form, "preferred"),
      minimum_months: months(form, "minimum_months"), relevant_months: months(form, "relevant_months"),
    };
    const additional = String(form.get("additional_details") ?? "").trim();
    if (!values.title) return;
    const path = base + "/phase2/jds/" + job.id;
    let revision = latest.revision;
    setPendingAction(publish ? "publish" : "save");
    setError(undefined);
    try {
      if (JSON.stringify(values) !== JSON.stringify(latest.facts) || additional !== latest.additional) {
        const next = await api<{ revision_id: string }>(path, {
          method: "PATCH", body: JSON.stringify({ revision_id: revision, facts: values, additional_details: additional }),
        });
        revision = next.revision_id;
        setSaved({ revision, facts: values, additional });
      }
      if (publish) {
        await api(path + "/publish", { method: "POST", body: JSON.stringify({ revision_id: revision }) });
        toast.success("JD publication queued", { description: "Matching starts after indexing on first publication." });
      } else {
        toast.success(revision !== job.revision_id ? "JD draft saved" : "No changes to save");
      }
      // Reload only after success; on failure the typed values and the error stay on screen.
      await reload();
      refresh();
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setPendingAction(undefined);
    }
  }

  return <form className={section} onSubmit={(event) => void submit(event)}>
    <h2 className="font-semibold">{job.published ? "Job requirements" : "Job description draft"}</h2>
    {(facts.minimum_months === null || !facts.required.length) && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
      Missing details · {[facts.minimum_months === null && "Minimum experience", !facts.required.length && "Required qualifications"].filter(Boolean).join(" · ")}
    </p>}
    <label htmlFor="phase2-job-title" className="block text-sm font-medium">Job title
      <Input id="phase2-job-title" className={field} name="title" maxLength={200} required defaultValue={facts.title} />
    </label>
    <label className="block text-sm font-medium">Summary
      <textarea className={area} name="summary" rows={4} maxLength={8000} defaultValue={facts.summary} />
    </label>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-medium">Required qualifications
        <textarea className={area} name="required" rows={4} defaultValue={facts.required.join("\n")} />
      </label>
      <label className="text-sm font-medium">Preferred qualifications
        <textarea className={area} name="preferred" rows={4} defaultValue={facts.preferred.join("\n")} />
      </label>
      <label htmlFor="phase2-job-minimum" className="text-sm font-medium">Minimum experience (months)
        <Input id="phase2-job-minimum" className={field} name="minimum_months" type="number" min={0} max={960} defaultValue={facts.minimum_months ?? ""} />
      </label>
      <label htmlFor="phase2-job-relevant" className="text-sm font-medium">Relevant experience (months)
        <Input id="phase2-job-relevant" className={field} name="relevant_months" type="number" min={0} max={960} defaultValue={facts.relevant_months ?? ""} />
      </label>
    </div>
    <details className="rounded-lg border p-3" open={Boolean(job.additional_details)}>
      <summary className="cursor-pointer text-sm font-medium">Add missing details or recruiter notes</summary>
      <textarea className={area} name="additional_details" rows={3} maxLength={4000}
        placeholder="Add any extra requirements or clarification for matching…" defaultValue={job.additional_details ?? ""} aria-label="Additional job details" />
    </details>
    {error && <ErrorNotice error={error} />}
    <div className="flex flex-wrap gap-2">
      <Button type="submit" variant="outline" className="min-w-28" disabled={busy || indexing} value="save"
        loading={pendingAction === "save"} loadingLabel="Saving draft">Save draft</Button>
      <Button type="submit" className="min-w-28" disabled={busy || indexing} value="publish"
        loading={pendingAction === "publish" || indexing} loadingLabel={indexing ? "Indexing job description" : "Publishing job description"}>
        {job.published ? "Save & publish" : "Publish JD"}
      </Button>
    </div>
  </form>;
}

function lines(form: FormData, field: string) {
  return String(form.get(field) ?? "").split("\n").map((line) => line.trim()).filter(Boolean);
}

function months(form: FormData, field: string) {
  const value = form.get(field);
  return value === "" ? null : Number(value);
}
