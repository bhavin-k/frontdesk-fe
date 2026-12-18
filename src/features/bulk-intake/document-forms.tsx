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

export function IdentityForm({ file }: {
  file: Pick<FileDetails, "facts" | "batch_id"> & { id: string | null; revision_id: string | null };
}) {
  const { base } = useBusiness();
  const router = useRouter();
  const refresh = useRefreshPhase2();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error>();

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!base || !file.id || busy) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name")).trim();
    const email = String(form.get("email")).trim();
    if (!name || !email) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await api<{ revision_id: string }>(base + "/phase2/files/" + file.id + "/identity", {
        method: "PATCH", body: JSON.stringify({ name, email }),
      });
      refresh();
      toast.success(file.revision_id ? "Contact details saved" : "Matching queued");
      router.replace(withReturn(workspacePath + "/cvs/" + result.revision_id,
        file.batch_id ? workspacePath + "/" + file.batch_id : workspacePath + "/cvs"));
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setBusy(false);
    }
  }

  return <form className={section} onSubmit={(event) => void submit(event)}>
    <h2 className="font-semibold">{file.revision_id ? "Contact details needed" : "Confirm candidate identity"}</h2>
    <div className="grid gap-4 sm:grid-cols-2">
      <label htmlFor="phase2-candidate-name" className="text-sm font-medium">Full name
        <Input id="phase2-candidate-name" className={field} name="name" required maxLength={200} defaultValue={file.facts?.name ?? ""} />
      </label>
      <label htmlFor="phase2-candidate-email" className="text-sm font-medium">Email
        <Input id="phase2-candidate-email" className={field} name="email" type="email" required maxLength={320} defaultValue={file.facts?.email ?? ""} />
      </label>
    </div>
    {error && <ErrorNotice error={error} />}
    <Button type="submit" className="min-w-56" loading={busy} loadingLabel="Confirming candidate identity">
      {file.revision_id ? "Save contact details" : "Confirm and start matching"}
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
  const facts = job.facts;

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!base || busy || indexing) return;
    const publish = event.nativeEvent.submitter?.getAttribute("value") === "publish";
    const form = new FormData(event.currentTarget);
    const values = {
      ...facts, title: String(form.get("title")).trim(), summary: String(form.get("summary")).trim(),
      required: lines(form, "required"), preferred: lines(form, "preferred"),
      minimum_months: months(form, "minimum_months"), relevant_months: months(form, "relevant_months"),
    };
    const additional = String(form.get("additional_details") ?? "").trim();
    if (!values.title) return;
    const path = base + "/phase2/jds/" + job.id;
    let revision = job.revision_id;
    setPendingAction(publish ? "publish" : "save");
    setError(undefined);
    try {
      if (JSON.stringify(values) !== JSON.stringify(facts) || additional !== (job.additional_details ?? "")) {
        const next = await api<{ revision_id: string }>(path, {
          method: "PATCH", body: JSON.stringify({ revision_id: revision, facts: values, additional_details: additional }),
        });
        revision = next.revision_id;
      }
      if (publish) {
        await api(path + "/publish", { method: "POST", body: JSON.stringify({ revision_id: revision }) });
        toast.success("JD publication queued", { description: "Matching starts after indexing on first publication." });
      } else {
        toast.success(revision !== job.revision_id ? "JD draft saved" : "No changes to save");
      }
    } catch (cause) {
      setError(cause as Error);
    } finally {
      await reload();
      refresh();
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
