// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { BusinessSettingsPage } from "@/features/dashboard/settings";

const fixtures = vi.hoisted(() => ({ api: vi.fn(), role: "admin" }));
vi.mock("@/features/recruitment/api", () => ({ api: fixtures.api }));
vi.mock("@/features/dashboard/business-context", () => ({
  useBusiness: () => ({ base: "/tenants/test", business: { name: "Fictional Co", role: fixtures.role } }),
}));
vi.mock("@/features/dashboard/ui", () => ({
  useResource: () => ({ data: { days: [0, 1, 2, 3, 4, 5, 6], start: 600, end: 1140 }, refetch: vi.fn() }),
  ErrorNotice: () => null,
}));

afterEach(() => { cleanup(); fixtures.api.mockReset(); fixtures.role = "admin"; });
const day = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const save = () => screen.getByRole("button", { name: "Save days and hours" }) as HTMLButtonElement;

it("saves the chosen days in week order", async () => {
  render(<BusinessSettingsPage />);
  expect(save().disabled).toBe(true);
  for (const name of ["Sunday", "Saturday", "Monday", "Monday"]) fireEvent.click(day(name));
  expect(day("Sunday").getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(save());
  await waitFor(() => expect(fixtures.api).toHaveBeenCalledWith("/tenants/test/screening-hours",
    { method: "PATCH", body: JSON.stringify({ days: [0, 1, 2, 3, 4], start: 600, end: 1140 }) }));
});

it("needs at least one day", () => {
  render(<BusinessSettingsPage />);
  for (const name of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]) fireEvent.click(day(name));
  expect(screen.getByRole("alert").textContent).toBe("Choose at least one day.");
  expect(save().disabled).toBe(true);
});

it("is read-only for recruiters", () => {
  fixtures.role = "recruiter";
  render(<BusinessSettingsPage />);
  expect(day("Monday").matches(":disabled")).toBe(true);
  expect(screen.queryByRole("button", { name: "Save days and hours" })).toBeNull();
});
