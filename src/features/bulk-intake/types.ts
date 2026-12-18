export type IntakeKind = "cv" | "jd";

export type BatchFile = {
  id: string;
  name: string;
  status: string;
  code: string | null;
  retryable: boolean;
  revision_id: string | null;
  opening_id: string | null;
  contact_needed?: boolean;
};

export type Batch = { id: string; kind: IntakeKind; files: BatchFile[] };

export type DocumentFacts = {
  title: string;
  summary: string;
  name: string | null;
  email: string | null;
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
export type ConfirmedDetails = { total_months?: number; relevant_months?: Record<string, number>; note?: string };

export type FileDetails = BatchFile & {
  kind: IntakeKind;
  opening_id: string | null;
  facts: DocumentFacts | null;
  pages: { number: number; text: string }[] | null;
  batch_id: string | null;
  page_count: number;
  phone_e164: string | null;
  experience?: DocumentedExperience | null;
  indexed?: boolean;
  hr_details?: ConfirmedDetails | null;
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

export type WorkspaceSummary = {
  jd_drafts: number;
  cv_confirmations: number;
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
  contact_needed?: boolean;
  candidate_notes?: string | null;
  candidate_note_answers?: Record<string, string> | null;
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
