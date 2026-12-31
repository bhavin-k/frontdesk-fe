// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApplicationPage } from "@/features/ats/pipeline";

const fixtures = vi.hoisted(() => ({
  api: vi.fn<(path: string, init: { body: string }) => Promise<object>>(),
  refetch: vi.fn(async () => ({})),
  application: {
    id: "application", candidate_id: "candidate", opening_id: "opening", resume_revision_id: "resume",
    name: "Fictional Candidate", title: "Engineer", step: "interview", interview_score: null,
    interview_at: "2027-01-05T10:30:00Z", events: [],
  },
}));

vi.mock("@/features/dashboard/business-context", () => ({ useBusiness: () => ({ base: "/tenants/test" }) }));
vi.mock("@/features/dashboard/ui", () => ({
  useResource: () => ({ data: fixtures.application, refetch: fixtures.refetch }),
  PageIntro: ({ title }: { title: string }) => <h1>{title}</h1>,
  ErrorNotice: ({ error }: { error: Error }) => <p role="alert">{error.message}</p>,
}));
vi.mock("@/features/bulk-intake/list-controls", () => ({
  useListControls: () => ({ here: "/dashboard/pipeline" }),
  BackLink: () => null,
  withReturn: (path: string) => path,
}));
vi.mock("@/features/bulk-intake/workspace", () => ({ workspacePath: "/dashboard/document-intake" }));
vi.mock("@/features/recruitment/api", () => ({ api: fixtures.api, displayTime: () => "" }));

const candidateNote = "Note to the candidate (meeting link, location or instructions)";

beforeEach(() => fixtures.api.mockReset());
afterEach(cleanup);

function requestIds() {
  return fixtures.api.mock.calls.map(([, init]) => JSON.parse(init.body).request_id);
}

it("reuses the request id when a failed reschedule is retried", async () => {
  fixtures.api.mockRejectedValueOnce(new Error("Network error")).mockResolvedValueOnce({});
  render(<ApplicationPage id="application" />);
  fireEvent.click(screen.getByRole("button", { name: "Reschedule interview" }));
  fireEvent.change(screen.getByLabelText("New interview date and time (IST)"), { target: { value: "2027-01-06T16:00" } });
  fireEvent.change(screen.getByLabelText(candidateNote), { target: { value: "The new time works." } });
  fireEvent.click(screen.getByRole("button", { name: "Reschedule & notify" }));
  await screen.findByText("Network error");
  fireEvent.click(screen.getByRole("button", { name: "Reschedule & notify" }));
  await waitFor(() => expect(fixtures.api).toHaveBeenCalledTimes(2));
  const [first, retry] = requestIds();
  expect(first).toBeTruthy();
  expect(retry).toBe(first);
});

it("never carries an internal note into another action or past cancel", async () => {
  fixtures.api.mockResolvedValue({});
  render(<ApplicationPage id="application" />);
  fireEvent.click(screen.getByRole("button", { name: "Reject application" }));
  fireEvent.change(screen.getByLabelText("Reason for this decision"), { target: { value: "Internal: weak system design." } });
  fireEvent.click(screen.getByRole("button", { name: "Reschedule interview" }));
  expect((screen.getByLabelText(candidateNote) as HTMLTextAreaElement).value).toBe("");
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  fireEvent.click(screen.getByRole("button", { name: "Reject application" }));
  expect((screen.getByLabelText("Reason for this decision") as HTMLTextAreaElement).value).toBe("");
});

it("starts a new request id for each newly opened action", async () => {
  fixtures.api.mockResolvedValue({});
  render(<ApplicationPage id="application" />);
  for (const note of ["First call", "Second call"]) {
    fireEvent.click(screen.getByRole("button", { name: "Log human call" }));
    fireEvent.change(screen.getByLabelText("Call notes"), { target: { value: note } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByLabelText("Call notes")).toBeNull());
  }
  const [first, second] = requestIds();
  expect(second).not.toBe(first);
});
