// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CallResults } from "@/features/ats/call-results";

const state = vi.hoisted(() => ({ change: vi.fn(), path: "", params: "", data: {} as Record<string, unknown> }));

vi.mock("@/features/bulk-intake/list-controls", async original => ({
  ...await original<typeof import("@/features/bulk-intake/list-controls")>(),
  useListControls: () => ({ params: new URLSearchParams(state.params), change: state.change }),
}));
vi.mock("@/features/dashboard/ui", () => ({
  useResource: (path: string) => { state.path = path; return { data: state.data }; },
  ErrorNotice: () => null,
  EmptyState: ({ title }: { title: string }) => <p>{title}</p>,
}));

beforeEach(() => {
  state.change.mockReset();
  state.params = "";
  state.data = {
    total: 10, answered: 6, average_seconds: 245, openings: [{ id: "opening-1", title: "Fictional Engineer" }],
    results: { completed: 3, declined: 3, no_answer: 3, failed: 1 },
  };
});
afterEach(cleanup);

const result = (name: RegExp) => screen.getByRole("link", { name });
const lit = (flow: string) => document.querySelector(`path[data-flow="${flow}"]`)?.getAttribute("data-lit");

it("shows the headline numbers and only the results that happened", () => {
  render(<CallResults />);
  expect(screen.getByText("60%")).toBeTruthy();
  expect(screen.getByText("50%")).toBeTruthy();
  expect(screen.getByText("4m 05s")).toBeTruthy();
  expect(result(/Answered → Screening completed: 3 candidates, 30%/)).toBeTruthy();
  expect(result(/Not answered → Call failed: 1 candidate, 10%/)).toBeTruthy();
  expect(screen.queryByRole("link", { name: /Voicemail/ })).toBeNull();
});

it("lights the chosen flow and describes it on hover and keyboard focus", () => {
  render(<CallResults />);
  const completed = result(/→ Screening completed/);
  fireEvent.pointerMove(completed);
  expect(screen.getByRole("tooltip").textContent).toBe("3 candidates · 30%Answered → Screening completed");
  expect([lit("completed"), lit("declined"), lit("failed")]).toEqual(["true", "false", "false"]);
  fireEvent.pointerLeave(completed);
  fireEvent.pointerOut(completed);
  expect(screen.queryByRole("tooltip")).toBeNull();
  fireEvent.pointerMove(screen.getByText("Answered", { selector: "text" }));
  expect([lit("completed"), lit("declined"), lit("failed")]).toEqual(["true", "true", "false"]);
  fireEvent.focus(result(/→ Call failed/));
  expect(screen.getByRole("tooltip").textContent).toContain("1 candidate · 10%");
});

it("opens the same candidates it counted", () => {
  state.params = "days=90&opening=opening-1&every_call=true";
  render(<CallResults />);
  expect(state.path).toBe("/ats/insights/calls?days=90&opening=opening-1&every_call=true");
  const link = result(/→ Candidate declined: 3 calls/);
  expect(link.getAttribute("href")).toBe("/dashboard/screening?result=declined&days=90&opening=opening-1&every_call=true");
});

it("starts with the last 30 days and changes the filters", () => {
  render(<CallResults />);
  expect(state.path).toBe("/ats/insights/calls?days=30");
  fireEvent.change(screen.getByLabelText("Period"), { target: { value: "all" } });
  expect(state.change).toHaveBeenCalledWith({ days: "all" });
  fireEvent.click(screen.getByRole("switch"));
  expect(state.change).toHaveBeenCalledWith({ every_call: "true" });
});

it("lists the same results as bars for narrow screens", () => {
  render(<CallResults />);
  const unanswered = within(screen.getByRole("region", { name: "Not answered" }));
  expect(unanswered.getAllByRole("link").map(link => link.textContent)).toEqual(["No answer or busy3 · 30%", "Call failed1 · 10%"]);
});

it("explains an empty period", () => {
  state.data = { total: 0, answered: 0, average_seconds: null, openings: [], results: {} };
  render(<CallResults />);
  expect(screen.getByText("No finished calls in this period")).toBeTruthy();
});
