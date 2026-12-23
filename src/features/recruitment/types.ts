export type Membership = {
  tenant_id: string;
  name: string;
  role: "admin" | "manager" | "recruiter" | "viewer";
};
export type Identity = { user_id: string; memberships: Membership[] };
export type Retention = {
  rejected_retention_days: number;
  other_candidate_retention_days: number;
};
export type Member = { user_id: string; role: Membership["role"]; name?: string | null; email?: string | null };
