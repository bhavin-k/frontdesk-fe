export type IntakeKind = "cv" | "jd";

export type IncomingEmail = {
  id: string;
  from_address: string;
  subject: string;
  received_at: string;
  preview: string;
  intent: string;
  files?: string[];
};

export type BatchFile = {
  id: string;
  name: string;
  status: string;
  code: string | null;
  retryable: boolean;
  revision_id: string | null;
  duplicate_revision_id?: string | null;
  opening_id: string | null;
  contact_needed?: boolean;
  has_asset?: boolean;
};

export type Batch = { id: string; kind: IntakeKind; files: BatchFile[]; source?: "email" | "upload" };

export type DocumentFacts = {
  title: string;
  summary: string;
  name: string | null;
  email: string | null;
  current_city?: string | null;
  current_state?: string | null;
  roles: string[];
  responsibilities: string[];
  skills: string[];
  certifications?: string[];
  education?: string[];
  achievements?: string[];
  employment?: { role: string; specialization: string; seniority: string; responsibilities: string[];
    start_month: string | null; end_month: string | null; current: boolean; evidence: Citation }[];
  projects?: { name: string; contribution: string; implementation: string; outcome: string; evidence: Citation }[];
  required: string[];
  preferred: string[];
  minimum_months: number | null;
  relevant_months: number | null;
  missing: string[];
};

type DocumentedExperience = { months: number; dates_incomplete: boolean };
export type ConfirmedDetails = { total_months?: number; relevant_months?: Record<string, number>; note?: string; current_city?: string; current_state?: string };

export type FileDetails = BatchFile & {
  kind: IntakeKind;
  opening_id: string | null;
  facts: DocumentFacts | null;
  pages: { number: number; text: string }[] | null;
  batch_id: string | null;
  page_count: number;
  phone_e164: string | null;
  city?: string | null;
  state?: string | null;
  experience?: DocumentedExperience | null;
  indexed?: boolean;
  hr_details?: ConfirmedDetails | null;
  email_source?: { sender: string; body_only?: boolean } | null;
  candidate_notes?: string | null;
  candidate_note_answers?: Record<string, string> | null;
  secondary_email?: string | null;
  sender_email?: string | null;
  matched_email?: string | null;
};

export type Citation = { page: number; quote: string };

export type Paged<T> = { items: T[]; total: number; limit: number; offset: number };

export type MatchRun = {
  id: string;
  revision_id: string;
  opening_id: string | null;
  kind?: IntakeKind;
  rematch?: boolean;
  title: string;
  status: string;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  checked: number | null;
  finalists: number | null;
  graded: number | null;
  matched: number | null;
  ready: number | null;
  failed: number | null;
  uncertain: number | null;
  last_error_code: string | null;
};

export const scoreBands = [
  ["0-25", "0–25%"],
  ["25-50", ">25–50%"],
  ["50-75", ">50–75%"],
  ["75-100", ">75–100%"],
] as const;
export type ScoreBand = typeof scoreBands[number][0];

export type WorkspaceSummary = {
  total_jds: number;
  total_cvs: number;
  cvs_above_threshold: number;
  score_bands: Partial<Record<ScoreBand, number>>;
  ready_for_hr: number;
  runs: MatchRun[];
  review_threshold: string | number;
};

export type CVDetails = {
  id: string | null;
  name: string | null;
  kind: "cv";
  batch_id: string | null;
  revision_id: string;
  candidate_id: string;
  status: string | null;
  facts: DocumentFacts;
  indexed: boolean;
  page_count: number;
  phone_e164: string | null;
  city?: string | null;
  state?: string | null;
  contact_needed?: boolean;
  candidate_notes?: string | null;
  candidate_note_answers?: Record<string, string> | null;
  email_source?: { sender: string; body_only?: boolean } | null;
  secondary_email?: string | null;
  hr_details?: ConfirmedDetails | null;
  experience?: DocumentedExperience | null;
  accepted: { opening_id: string; job_revision_id: string; title: string }[];
  match_run: MatchRun | null;
};

export type JobDetails = {
  id: string;
  title: string;
  revision_id: string;
  published: boolean;
  opening_status: "draft" | "open" | "closed" | "archived";
  archived?: boolean;
  publication_job: { status: string; last_error_code: string | null } | null;
  additional_details?: string;
  opening_form?: { description: string; has_attachment: boolean } | null;
  conflicts?: string[];
  facts: DocumentFacts;
  pages: { number: number; text: string }[];
  file_id: string | null;
  match_run: MatchRun | null;
};
