export type Membership = {
  tenant_id: string;
  name: string;
  role: "admin" | "recruiter";
};
export type CompanyInvite = { id: string; name: string; role: Membership["role"] };
export type Identity = { user_id: string; memberships: Membership[]; invites: CompanyInvite[] };
export type MemberInvite = {
  id: string; email: string; role: Membership["role"];
  status: "pending" | "expired" | "joined" | "cancelled"; sent_at: string; expires_at: string;
};
export type Retention = {
  rejected_retention_days: number;
  other_candidate_retention_days: number;
};
export type Member = { user_id: string; role: Membership["role"]; name?: string | null; email?: string | null };
