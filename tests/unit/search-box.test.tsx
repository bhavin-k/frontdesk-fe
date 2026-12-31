// @vitest-environment jsdom

import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SearchBox } from "@/features/bulk-intake/list-controls";

vi.mock("next/navigation", () => ({ useRouter: vi.fn(), usePathname: vi.fn(), useSearchParams: vi.fn() }));

const urlDelayMs = 500;
const changes: string[] = [];
let setExternal: (value: string) => void = () => undefined;

// Mirrors the URL round trip: the parent value only changes after router.replace settles.
function Harness() {
  const [value, setValue] = useState("");
  setExternal = setValue;
  return <SearchBox label="Search" value={value} onChange={(next) => {
    changes.push(next);
    setTimeout(() => setValue(next), urlDelayMs);
  }} />;
}

function type(text: string) {
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: text } });
}

beforeEach(() => {
  vi.useFakeTimers();
  changes.length = 0;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("keeps characters typed while the URL catches up and does not trim them", () => {
  render(<Harness />);
  const box = () => (screen.getByRole("searchbox") as HTMLInputElement).value;
  type("ada");
  act(() => vi.advanceTimersByTime(300));
  type("ada lo");
  act(() => vi.advanceTimersByTime(300));
  expect(changes).toEqual(["ada", "ada lo"]);
  // The URL now echoes the older "ada" after "ada lo" was already sent.
  act(() => vi.advanceTimersByTime(200));
  expect(box()).toBe("ada lo");
  type("ada lo ");
  act(() => vi.advanceTimersByTime(1000));
  expect(box()).toBe("ada lo ");
  expect(changes).toEqual(["ada", "ada lo"]);
});

it("follows a value changed from outside, such as browser back", () => {
  render(<Harness />);
  type("draft");
  act(() => vi.advanceTimersByTime(1000));
  act(() => setExternal("older"));
  expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("older");
});
