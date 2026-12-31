// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ScreeningResult } from "@/features/ats/screening-result";

const question = (position: number, score: number | null, answer_status = "confirmed") => ({
  position, prompt_text: "Fictional question " + position, category: "technical", score,
  grade_reason: null, answer_status, evidence: [],
});

const fixtures = vi.hoisted(() => ({ summary: {} as Record<string, unknown> }));

vi.mock("@/features/dashboard/business-context", () => ({ useBusiness: () => ({ base: "/tenants/test", business: { role: "recruiter" } }) }));
vi.mock("@/features/bulk-intake/list-controls", () => ({
  useListControls: () => ({ here: "/dashboard/screening" }),
  BackLink: () => null,
  withReturn: (path: string) => path,
}));
vi.mock("@/features/dashboard/ui", () => ({
  useResource: () => ({ data: fixtures.summary }),
  PageIntro: ({ title }: { title: string }) => <h1>{title}</h1>,
  ErrorNotice: () => null,
}));

function summary(grading_status: string, questions: ReturnType<typeof question>[]) {
  fixtures.summary = {
    application_id: "application", full_name: "Fictional Candidate", title: "Engineer", status: "completed",
    grading_status, question_count: questions.length, scored_count: questions.filter((item) => item.score !== null).length,
    overall_score: null, technical_score: 60, general_score: null, attempts: [], questions,
  };
}

afterEach(cleanup);

function scoreFor(prompt: string) {
  return within(screen.getByText(prompt).closest("article")!).getByText(/%|Needs review|—/).textContent;
}

it("labels held-back answers as needing review instead of pending", () => {
  summary("needs_review", [question(1, 60), question(2, null)]);
  render(<ScreeningResult id="screening" />);
  expect(screen.getByRole("status").textContent).toContain("Needs review — some answers couldn't be scored automatically");
  expect(screen.queryByText("Pending")).toBeNull();
  expect(screen.getAllByText("Needs review")).toHaveLength(3);
  expect(scoreFor("1. Fictional question 1")).toBe("60.00%");
  expect(scoreFor("2. Fictional question 2")).toBe("Needs review");
});

it("keeps the pending label while grading is still running", () => {
  summary("pending", [question(1, null)]);
  render(<ScreeningResult id="screening" />);
  expect(screen.getAllByText("Pending")).toHaveLength(2);
  expect(screen.queryByText(/Needs review/)).toBeNull();
});
