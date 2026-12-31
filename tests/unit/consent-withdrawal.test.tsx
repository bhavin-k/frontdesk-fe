// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CandidateBooking } from "@/features/ats/candidate-booking";
import { WithdrawConsent } from "@/features/ats/withdraw-consent";
import { ApiError } from "@/features/recruitment/api";

const fixtures = vi.hoisted(() => ({
  role: "recruiter",
  api: vi.fn<(path: string, init: RequestInit) => Promise<object>>(),
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/features/dashboard/business-context", () => ({ useBusiness: () => ({ base: "/tenants/test", business: { role: fixtures.role } }) }));
vi.mock("@/features/recruitment/api", async (original) => ({
  ...await original<typeof import("@/features/recruitment/api")>(), api: fixtures.api,
}));
vi.mock("sonner", () => ({ toast: fixtures.toast }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  fixtures.role = "recruiter";
});

const token = "a".repeat(32) + ".1999999999." + "b".repeat(64);

function confirmWithdrawal(open: string) {
  fireEvent.click(screen.getByRole("button", { name: open }));
  fireEvent.click(screen.getByRole("button", { name: "Withdraw and delete" }));
}

it("lets HR record a withdrawn consent after confirming", async () => {
  fixtures.api.mockResolvedValue({ status: "consent_withdrawn" });
  const refetch = vi.fn();
  render(<WithdrawConsent screening="screening" onWithdrawn={refetch} />);
  confirmWithdrawal("Withdraw consent");
  await waitFor(() => expect(refetch).toHaveBeenCalled());
  expect(fixtures.api).toHaveBeenCalledWith("/tenants/test/ats/screenings/screening/withdraw-consent", { method: "POST", body: "{}" });
  expect(fixtures.toast.success).toHaveBeenCalled();
});

it("tells HR to wait while the call is in progress", async () => {
  fixtures.api.mockRejectedValue(new ApiError("Wait for the current call to finish first.", 409, "ACTIVE_CALL"));
  const refetch = vi.fn();
  render(<WithdrawConsent screening="screening" onWithdrawn={refetch} />);
  confirmWithdrawal("Withdraw consent");
  await waitFor(() => expect(fixtures.toast.error).toHaveBeenCalledWith("A call is in progress. Withdraw consent after it ends."));
  expect(refetch).not.toHaveBeenCalled();
});

it("hides the action from viewers", () => {
  fixtures.role = "viewer";
  render(<WithdrawConsent screening="screening" onWithdrawn={vi.fn()} />);
  expect(screen.queryByRole("button")).toBeNull();
});

function candidateBackend(withdraw: Response) {
  const fetcher = vi.fn<typeof fetch>(async (url) => {
    const path = String(url);
    if (path.endsWith("/consent")) return Response.json({ consent: "given" });
    if (path.endsWith("/withdraw-consent")) return withdraw;
    return Response.json({ error: { message: "This booking link is invalid or expired." } }, { status: 404 });
  });
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

it("lets the candidate withdraw consent once the link no longer books", async () => {
  const fetcher = candidateBackend(Response.json({ status: "consent_withdrawn" }));
  render(<CandidateBooking token={token} />);
  await screen.findByText(/can still withdraw your consent/);
  expect(screen.queryByRole("alert")).toBeNull();
  confirmWithdrawal("Withdraw consent and delete my call data");
  await screen.findByText(/You withdrew your consent/);
  expect(fetcher).toHaveBeenLastCalledWith("/api/screening-booking/" + token + "/withdraw-consent", expect.objectContaining({ method: "POST" }));
});

it("shows the candidate why consent cannot be withdrawn during a call", async () => {
  candidateBackend(Response.json({ error: { code: "ACTIVE_CALL", message: "Wait for the current call to finish first." } }, { status: 409 }));
  render(<CandidateBooking token={token} />);
  await screen.findByText(/can still withdraw your consent/);
  confirmWithdrawal("Withdraw consent and delete my call data");
  expect((await screen.findByRole("alert")).textContent).toBe("Wait for the current call to finish first.");
  expect(screen.queryByText(/You withdrew your consent/)).toBeNull();
});

it("keeps the link error when there is no consent to withdraw", async () => {
  vi.stubGlobal("fetch", vi.fn<typeof fetch>(async (url) => String(url).endsWith("/consent")
    ? Response.json({ consent: "none" })
    : Response.json({ error: { message: "This booking link is invalid or expired." } }, { status: 404 })));
  render(<CandidateBooking token={token} />);
  expect((await screen.findByRole("alert")).textContent).toBe("This booking link is invalid or expired.");
  expect(screen.queryByRole("button")).toBeNull();
});
