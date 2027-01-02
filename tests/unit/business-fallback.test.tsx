// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { BusinessBoundary, BusinessProvider, useBusiness } from "@/features/dashboard/business-context";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/features/recruitment/api", () => ({ api: vi.fn(), tenantPath: (id: string) => "/tenants/" + id }));

const identity = {
  user_id: "user",
  invites: [],
  memberships: [
    { tenant_id: "first", name: "First Fictional Co", role: "recruiter" as const },
    { tenant_id: "second", name: "Second Fictional Co", role: "admin" as const },
  ],
};

function Current() {
  return <p>{useBusiness().business?.name}</p>;
}

function renderWith(initialBusinessId: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}>
    <BusinessProvider userId="user" initialBusinessId={initialBusinessId} initialIdentity={identity}>
      <BusinessBoundary><Current /></BusinessBoundary>
    </BusinessProvider>
  </QueryClientProvider>);
}

afterEach(() => {
  cleanup();
  document.cookie = "recruitment-business=; Path=/; Max-Age=0";
});

it("falls back to the first business and rewrites a stale workspace cookie", async () => {
  document.cookie = "recruitment-business=removed; Path=/";
  renderWith("removed");
  expect(screen.getByText("First Fictional Co")).toBeTruthy();
  expect(screen.queryByText("workspace.createTitle")).toBeNull();
  await waitFor(() => expect(document.cookie).toContain("recruitment-business=first"));
});

it("keeps a selected business that is still a membership", () => {
  document.cookie = "recruitment-business=second; Path=/";
  renderWith("second");
  expect(screen.getByText("Second Fictional Co")).toBeTruthy();
  expect(document.cookie).toContain("recruitment-business=second");
});
