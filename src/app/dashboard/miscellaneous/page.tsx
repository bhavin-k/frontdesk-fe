"use client";

import Link from "next/link";
import { useState } from "react";
import { Inbox, MailQuestion, UsersRound } from "lucide-react";
import { PhoneReview, WithdrawalReview } from "@/features/ats/notifications";
import { workspacePath } from "@/features/bulk-intake/workspace";
import type { IncomingEmail } from "@/features/bulk-intake/types";
import { useBusiness } from "@/features/dashboard/business-context";
import { ErrorNotice, useResource } from "@/features/dashboard/ui";
import { api, displayTime } from "@/features/recruitment/api";
import { Button } from "@/components/ui/button";

type Queue = {
  items: IncomingEmail[];
  conflicts: { id: string; name: string }[];
  more: boolean;
};

export default function Miscellaneous() {
  const { base, business } = useBusiness();
  const [offset, setOffset] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error>();
  const { data, isPending, refetch, error: loadError } = useResource<Queue>(
    "/phase2/email-intake?offset=" + offset, { poll: 15000, enabled: business?.role !== "viewer" }
  );
  async function resolve(id?: string) {
    if (!base || saving) return;
    setSaving(true);
    setError(undefined);
    try {
      if (!id && !window.confirm("Clear all email exceptions across every page? This deletes the messages from Frontdesk. Your connected mailbox, CVs and candidate records are kept.")) return;
      const action = id ? id + "/reprocess" : "clear";
      await api(base + "/phase2/email-intake/" + action, { method: "POST", body: "{}" });
      if (!id) setOffset(0);
      if (id && offset && data?.items.length === 1) setOffset(offset - 20);
      await refetch();
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setSaving(false);
    }
  }
  if (business?.role === "viewer") return <p>Recruiter access is required.</p>;
  return <main className="space-y-6">
    <h1 className="type-page-title">Miscellaneous</h1>
    <WithdrawalReview />
    <section className="space-y-4 rounded-xl border bg-card p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><UsersRound size={19}/>Possible duplicates</h2>
      {data?.conflicts.map(file => <Link key={file.id} href={workspacePath+"/files/"+file.id}
        className="flex flex-wrap justify-between gap-2 border-b py-3 text-sm">
        <span className="break-all">{file.name}</span><span className="underline">Check candidate identity</span>
      </Link>)}
      <PhoneReview embedded />
    </section>
    <section className="rounded-xl border bg-card">
      <header className="space-y-1 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><MailQuestion size={19}/>Emails to review</h2>
          <Button variant="outline" size="sm" className="text-destructive" disabled={saving || !data?.items.length} onClick={()=>void resolve()}>Clear all emails</Button>
        </div>
        <p className="text-sm text-muted-foreground">Review messages the system couldn’t match to a CV. Reprocessing reads the original email again and runs the usual file checks.</p>
      </header>
      {isPending && <p role="status" className="p-5">Checking incoming mail…</p>}
      {(loadError || error) && <ErrorNotice error={(loadError || error)!} />}
      {data && !data.items.length && <div className="flex items-center gap-2 border-t p-5 text-muted-foreground"><Inbox size={18}/>No emails waiting for review.</div>}
      {data?.items.map(mail => <article key={mail.id} className="space-y-2 border-t p-5 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <strong className="break-all">{mail.subject || "No subject"}</strong>
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">
            {mail.intent === "suspicious" ? "Flagged" : mail.intent === "unrelated" ? "Rejected by filter" : mail.intent === "rejected" ? "CV rejected" : mail.intent === "failed" ? "Processing failed" : mail.intent === "application" ? "Missing CV" : "Needs review"}
          </span>
        </div>
        <p className="break-all text-muted-foreground">{mail.from_address} · {displayTime(mail.received_at)}</p>
        {!!mail.files?.length && <p className="break-all">Attachments · {mail.files.join(", ")}</p>}
        <details><summary className="cursor-pointer font-medium">Preview email</summary>
          <p className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-muted p-3">{mail.preview || "No message text"}</p>
        </details>
        <div className="flex flex-wrap items-center gap-4">
          <Button size="sm" variant="outline" disabled={saving} onClick={()=>void resolve(mail.id)}>
            {mail.intent === "suspicious" ? "Recheck flagged email" : "Reprocess as CV"}
          </Button>
          <Link href={workspacePath+"?kind=cv"} className="underline">Upload CV</Link>
        </div>
      </article>)}
      {data && (offset>0 || data.more) && <div className="flex justify-end gap-2 border-t p-4">
        <Button variant="outline" disabled={!offset || saving} onClick={()=>setOffset(offset-20)}>Previous</Button>
        <Button variant="outline" disabled={!data.more || saving} onClick={()=>setOffset(offset+20)}>Next</Button>
      </div>}
    </section>
  </main>;
}
