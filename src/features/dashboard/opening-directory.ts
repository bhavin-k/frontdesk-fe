"use client";

import { useQuery } from "@tanstack/react-query";
import { api, recruitmentQueryKey } from "@/features/recruitment/api";
import type { OpeningDirectoryItem } from "@/features/recruitment/types";
import { useBusiness } from "./business-context";

/** Every opening's list fields in one request, for title/location filters and status counts. */
export function useOpeningDirectory() {
  const { base, userId } = useBusiness();
  return useQuery({
    queryKey: recruitmentQueryKey(userId, base, "opening-directory"),
    enabled: !!base,
    staleTime: 60000,
    queryFn: async ({ signal }) =>
      (
        await api<{ items: OpeningDirectoryItem[] }>(
          `${base}/openings/directory`,
          {},
          signal,
        )
      ).items,
  });
}
