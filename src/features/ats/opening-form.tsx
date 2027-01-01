"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useBusiness } from "@/features/dashboard/business-context";
import { ErrorNotice, PageIntro } from "@/features/dashboard/ui";
import { api } from "@/features/recruitment/api";
import { experienceMonths } from "@/lib/locale";

export function OpeningForm() {
  const { base } = useBusiness();
  const router = useRouter();
  const query = useQueryClient();
  const ids = useRef<{ opening: string; batch: string }>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error>();
  return <div className="space-y-6">
    <PageIntro title="Create opening" description="Describe the role and attach a job description if you have one."
      actions={<Button variant="outline" render={<Link href="/dashboard/openings" />}>Openings</Button>} />
    <form className="max-w-2xl space-y-5 rounded-xl border bg-card p-6" onSubmit={async (event) => {
      event.preventDefault();
      if (!base || busy) return;
      const form = new FormData(event.currentTarget);
      const file = form.get("attachment");
      const attachment = file instanceof File && file.size > 0 ? file : null;
      if (attachment && (attachment.size > 10 * 1024 * 1024 || !/\.(pdf|docx)$/i.test(attachment.name))) {
        setError(new Error("Choose a PDF or DOCX up to 10 MB."));
        return;
      }
      ids.current ??= { opening: crypto.randomUUID(), batch: crypto.randomUUID() };
      const { opening, batch } = ids.current;
      setBusy(true);
      setError(undefined);
      try {
        await api(base + "/phase2/jds", { method: "POST", body: JSON.stringify({
          id: opening, title: form.get("title"), description: form.get("description"),
          requirements: form.get("requirements"), minimum_months: experienceMonths(form.get("minimum")),
          has_attachment: Boolean(attachment),
        }) });
        if (attachment) {
          const result = await api<{ files: { id: string }[] }>(base + "/phase2/batches", {
            method: "POST", body: JSON.stringify({ id: batch, kind: "jd", opening_id: opening,
              files: [{ name: attachment.name, size: attachment.size }] }),
          });
          const upload = new FormData();
          upload.set("file", attachment);
          await api(base + "/phase2/batches/" + batch + "/files/" + result.files[0].id, {
            method: "POST", body: upload,
          });
        }
        void query.invalidateQueries({ queryKey: ["recruitment"] });
        router.push("/dashboard/openings/" + opening);
      } catch (cause) {
        setError(cause instanceof Error ? cause : new Error("The opening could not be saved."));
        setBusy(false);
      }
    }}>
      <fieldset disabled={busy || !base} className="space-y-5">
        <label htmlFor="opening-title" className="block space-y-2 text-sm font-medium">Job title <Input id="opening-title" name="title" required maxLength={200} /></label>
        <label htmlFor="opening-description" className="block space-y-2 text-sm font-medium">Job description <Textarea id="opening-description" name="description" required maxLength={8000} rows={5} /></label>
        <label htmlFor="opening-requirements" className="block space-y-2 text-sm font-medium">Requirements <Textarea id="opening-requirements" name="requirements" maxLength={4000} rows={3} /></label>
        <label htmlFor="opening-minimum" className="block space-y-2 text-sm font-medium">Minimum experience (years) <Input id="opening-minimum" name="minimum" type="number" min={0} max={80} step="any" placeholder="e.g. 2 or 2.5" /></label>
        <label htmlFor="opening-attachment" className="block space-y-2 text-sm font-medium">Attach JD (optional) <Input id="opening-attachment" name="attachment" type="file" accept=".pdf,.docx" /></label>
        {error && <ErrorNotice error={error} />}
        <Button type="submit" loading={busy}>Create opening</Button>
      </fieldset>
    </form>
  </div>;
}
