import { useRouter } from "next/navigation";
import { useState, type SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useRefreshPhase2, workspacePath } from "@/features/bulk-intake/workspace";
import { useBusiness } from "@/features/dashboard/business-context";
import { ErrorNotice } from "@/features/dashboard/ui";
import { api, ApiError } from "@/features/recruitment/api";

type Decision = "accept" | "reject";
type DecisionResponse = { after_data: { cv: string; decision: Decision; question_bank_opening?: string | null } };
type Props = { path: string; title: string; refresh: () => Promise<unknown>; manualReview?: boolean };

export function DecisionForm({ path, title, refresh, manualReview = false }: Props) {
  const { t } = useTranslation("dashboard");
  const { base } = useBusiness();
  const router = useRouter();
  const refreshPhase2 = useRefreshPhase2();
  const [decision, setDecision] = useState<Decision>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error>();

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    if (!base || !decision || !reason || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await api<DecisionResponse>(base + path + "/decision", {
        method: "POST", body: JSON.stringify({ decision, reason, manual_review: manualReview }),
      });
      if (result.after_data.decision === "accept") {
        const target = workspacePath + "/cvs/" + result.after_data.cv;
        toast.success(manualReview ? t("phase2.candidateShortlisted") : "Candidate accepted", {
          description: title, action: { label: "Open accepted CV", onClick: () => router.push(target) },
        });
        const opening = result.after_data.question_bank_opening;
        if (opening) toast.info("Publish screening questions before booking", {
          id: "question-bank-" + opening,
          action: { label: "Set up questions", onClick: () => router.push("/dashboard/question-studio?opening=" + opening) },
        });
      } else {
        toast.success("Match rejected", { description: title });
      }
      await refresh();
      refreshPhase2();
      setDecision(undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error(t("phase2.decisionFailed")));
      if (cause instanceof ApiError && cause.status === 409) await refresh();
    } finally {
      setBusy(false);
    }
  }

  return <section className="min-w-0 space-y-3 rounded-xl border bg-card p-5">
    <h2 className="font-semibold">{manualReview ? t("phase2.manualReview") : "HR decision"}</h2>
    {manualReview && <p className="text-sm text-muted-foreground">{t("phase2.manualReviewHint")}</p>}
    {!decision ? <div className="flex gap-2">
      <Button onClick={() => setDecision("accept")}>{manualReview ? t("phase2.shortlistManually") : t("phase2.accept")}</Button>
      {!manualReview && <Button variant="outline" onClick={() => setDecision("reject")}>{t("phase2.reject")}</Button>}
    </div> : <form className="space-y-3" onSubmit={(event) => void submit(event)}>
      <label className="block text-sm font-medium">{manualReview
        ? t("phase2.shortlistReason") : decision === "accept" ? "Reason for accepting" : "Reason for rejecting"}
        <textarea name="reason" required maxLength={1000} rows={3} disabled={busy}
          className="mt-1.5 block w-full rounded-md border bg-background p-2 text-sm" />
      </label>
      {error && <ErrorNotice error={error} />}
      <div className="flex gap-2">
        <Button type="submit" className="min-w-40" loading={busy} loadingLabel="Saving decision">
          {manualReview ? t("phase2.confirmShortlist") : decision === "accept" ? "Confirm acceptance" : "Confirm rejection"}
        </Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => setDecision(undefined)}>{t("phase2.cancel")}</Button>
      </div>
    </form>}
  </section>;
}
