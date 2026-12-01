"use client";

import { useQuery } from "@tanstack/react-query";
import { api, recruitmentQueryKey } from "@/features/recruitment/api";
import { useBusiness } from "./business-context";

export type ReviewSummary = {
  applications: number;
  uploads: number;
  identities: number;
  total: number;
};

/** Review badge counts from one COUNT query on the backend (shared by sidebar and toolbar). */
export function useReviewSummary() {
  const { base, userId } = useBusiness();
  return useQuery({
    queryKey: recruitmentQueryKey(userId, base, "review-summary"),
    enabled: !!base,
    refetchInterval: 30000,
    queryFn: ({ signal }) =>
      api<ReviewSummary>(`${base}/review-queue/summary`, {}, signal),
  });
}
