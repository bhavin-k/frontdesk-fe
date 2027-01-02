// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { BusinessBoundary, BusinessProvider, useBusiness } from "@/features/dashboard/business-context";
import type { Identity } from "@/features/recruitment/types";

const fixtures = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/features/recruitment/api", () => ({ api: fixtures.api, tenantPath: (id: string) => "/tenants/" + id }));

const invite = { id: "invite", name: "Fictional Co", role: "recruiter" as const };
const joined = { tenant_id: "new", name: "Fictional Co", role: "recruiter" as const };
const old = { tenant_id: "old", name: "Old Co", role: "admin" as const };

function Current() {
  return <p>{"Working in " + useBusiness().business?.name}</p>;
}

function renderWith(memberships: Identity["memberships"]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}>
    <BusinessProvider userId="user" initialIdentity={{ user_id: "user", memberships, invites: [invite] }}>
      <BusinessBoundary><Current /></BusinessBoundary>
    </BusinessProvider>
  </QueryClientProvider>);
}

afterEach(() => {
  cleanup();
  fixtures.api.mockReset();
  document.cookie = "recruitment-business=; Path=/; Max-Age=0";
});

it.each([["a new person", []], ["someone with another company", [old]]])("lets %s join and opens that company", async (_, memberships) => {
  fixtures.api.mockImplementation(async (path: string) => path === "/me"
    ? { user_id: "user", memberships: [...memberships, joined], invites: [] } : { tenant_id: "new", role: "recruiter" });
  renderWith(memberships);
  expect(screen.queryByText("workspace.createTitle")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "invite.join" }));
  await waitFor(() => expect(screen.getByText("Working in Fictional Co")).toBeTruthy());
  expect(fixtures.api).toHaveBeenCalledWith("/member-invites/invite/accept", { method: "POST", body: "{}" });
  expect(screen.queryByRole("button", { name: "invite.join" })).toBeNull();
  expect(document.cookie).toContain("recruitment-business=new");
});

it("still lets an invited person create their own company", () => {
  renderWith([]);
  fireEvent.click(screen.getByRole("button", { name: "invite.createInstead" }));
  expect(screen.getByText("workspace.createTitle")).toBeTruthy();
});

it("explains when an invite no longer works", async () => {
  fixtures.api.mockImplementation(async (path: string) => {
    if (path === "/me") return { user_id: "user", memberships: [old], invites: [] };
    throw new Error("This invite was cancelled or has expired. Ask for a new one.");
  });
  renderWith([old]);
  fireEvent.click(screen.getByRole("button", { name: "invite.join" }));
  await waitFor(() => expect(screen.getByText(/cancelled or has expired/)).toBeTruthy());
  await waitFor(() => expect(screen.queryByRole("button", { name: "invite.join" })).toBeNull());
  expect(screen.getByText("Working in Old Co")).toBeTruthy();
});
