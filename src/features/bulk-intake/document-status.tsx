import { cn } from "@/lib/utils";

export const activeFiles = new Set(["queued", "processing", "matching", "publishing"]);

const states: Record<string, [string, string]> = {
  awaiting_upload: ["Awaiting upload", "neutral"],
  queued: ["Queued", "blue"],
  processing: ["Processing", "blue"],
  publishing: ["Indexing", "blue"],
  matching: ["Matching", "blue"],
  draft: ["Draft", "amber"],
  draft_update: ["Draft update", "amber"],
  identity_review: ["Confirm identity", "amber"],
  needs_review: ["Needs review", "amber"],
  missing_details: ["Missing details", "amber"],
  held: ["Needs review", "amber"],
  published: ["Published", "green"],
  open: ["Open", "green"],
  pending_publication: ["Pending publication", "amber"],
  update_pending: ["Update pending", "amber"],
  ready: ["Ready", "green"],
  duplicate: ["Existing candidate", "neutral"],
  accept: ["Accepted", "green"],
  reject: ["Rejected", "red"],
  rejected: ["Rejected", "red"],
  failed: ["Failed", "red"],
  scored: ["Graded", "neutral"],
  closed: ["Closed", "neutral"],
  archived: ["Archived", "neutral"],
  deleted: ["Deleted", "neutral"],
};

const tones: Record<string, string> = {
  neutral: "bg-muted text-muted-foreground",
  blue: "bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  amber: "bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  green: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  red: "bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-200",
};

export function DocumentStatus({ status }: { status: string }) {
  const [label, color] = states[status] ?? [status.replaceAll("_", " "), "neutral"];
  return <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium", tones[color])}>
    <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />{label}
  </span>;
}
