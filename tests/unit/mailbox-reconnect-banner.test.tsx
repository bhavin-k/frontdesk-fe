// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MailboxReconnectBanner } from "@/features/ats/mailbox-reconnect-banner";

const state = vi.hoisted(() => ({
  role: "admin",
  reconnect: [] as { id: string; provider: string; address: string }[],
}));

vi.mock("@/features/dashboard/business-context", () => ({
  useBusiness: () => ({ business: { role: state.role } }),
}));
vi.mock("@/features/dashboard/ui", () => ({
  useResource: () => ({ data: { alerts: [], reviews: [], reconnect: state.reconnect } }),
}));

afterEach(() => {
  cleanup();
  state.role = "admin";
  state.reconnect = [];
});

it("stays hidden while every inbox works", () => {
  render(<MailboxReconnectBanner />);
  expect(screen.queryByRole("alert")).toBeNull();
});

it("names the broken inbox and sends admins to reconnect it", () => {
  state.reconnect = [{ id: "m1", provider: "gmail", address: "hr@example.com" }];
  render(<MailboxReconnectBanner />);
  expect(screen.getByRole("alert").textContent).toContain("Gmail inbox hr@example.com needs reconnecting");
  expect(screen.getByRole("link", { name: "Reconnect" }).getAttribute("href")).toBe("/dashboard/settings/integrations");
});

it("tells recruiters to ask an administrator", () => {
  state.role = "recruiter";
  state.reconnect = [{ id: "m1", provider: "outlook", address: "jobs@example.com" }];
  render(<MailboxReconnectBanner />);
  expect(screen.getByRole("alert").textContent).toContain("Ask a workspace administrator");
  expect(screen.queryByRole("link", { name: "Reconnect" })).toBeNull();
});
