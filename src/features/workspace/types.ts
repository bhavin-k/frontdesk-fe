export const stages = [
  "review",
  "shortlisted",
  "screening",
  "interview",
  "offer",
  "hired",
  "rejected",
  "withdrawn",
] as const;
export type Stage = (typeof stages)[number];
export const transitions: Record<Stage, Stage[]> = {
  review: ["shortlisted", "rejected", "withdrawn"],
  shortlisted: ["review", "screening", "interview", "rejected", "withdrawn"],
  screening: ["shortlisted", "interview", "rejected", "withdrawn"],
  interview: ["screening", "offer", "rejected", "withdrawn"],
  offer: ["interview", "hired", "rejected", "withdrawn"],
  hired: [],
  rejected: ["review"],
  withdrawn: ["review"],
};
export type HiringApplication = {
  id: string;
  candidate_id: string;
  candidate_name: string | null;
  opening_id: string;
  opening_title: string;
  status: string;
  stage: Stage;
  revision: number;
  score: number | null;
  upload_id: string | null;
  created_at: string;
  updated_at: string;
};
export type Pool = {
  id: string;
  name: string;
  description: string;
  archived: boolean;
  revision: number;
  members: number;
};
export type Activity = {
  notes: { id: string; body: string; author_id: string; created_at: string }[];
  events: {
    id: string;
    application_id: string;
    from: Stage;
    to: Stage;
    reason: string;
    created_at: string;
  }[];
  tags: string[];
  tags_revision: number;
};
