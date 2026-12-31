// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ScreeningCatalog } from "@/features/ats/screening-catalog";

const state = vi.hoisted(() => ({ change: vi.fn(), data: {} as Record<string, unknown> }));

vi.mock("@/features/bulk-intake/list-controls", () => ({
  useListControls: () => ({
    params: new URLSearchParams(), here: "/dashboard/screening", page: 1, size: 20,
    query: () => new URLSearchParams(), change: state.change,
  }),
  Pagination: () => null,
  SearchBox: () => null,
  SelectFilter: () => null,
  withReturn: (path: string) => path,
}));
vi.mock("@/features/dashboard/ui", () => ({
  useResource: () => ({ data: state.data }),
  PageIntro: ({ title }: { title: string }) => <h1>{title}</h1>,
  ErrorNotice: () => null,
  EmptyState: () => null,
}));

const scrollIntoView = vi.fn();

beforeEach(() => {
  state.change.mockReset();
  scrollIntoView.mockReset();
  state.data = {
    items: [], total: 0,
    openings: [{ id: "opening-1", title: "Fictional Engineer", total: 2, completed: 0, attention: 2 }],
  };
  Element.prototype.scrollIntoView = scrollIntoView;
  window.matchMedia = vi.fn().mockReturnValue({ matches: false });
});

afterEach(cleanup);

function placeResults(top: number) {
  const results = screen.getByRole("region", { name: "Screening calls" });
  results.getBoundingClientRect = () => ({ top } as DOMRect);
}

function reloadWithNewData(view: ReturnType<typeof render>) {
  state.data = { ...state.data };
  view.rerender(<ScreeningCatalog />);
}

it("scrolls to the screening list once the chosen opening's results load", () => {
  const view = render(<ScreeningCatalog />);
  placeResults(window.innerHeight + 200);
  fireEvent.click(screen.getByRole("button", { name: /Fictional Engineer/ }));
  expect(state.change).toHaveBeenCalledWith({ opening: "opening-1" });
  reloadWithNewData(view);
  expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
});

it("leaves the page alone when the list is already in view", () => {
  const view = render(<ScreeningCatalog />);
  placeResults(200);
  fireEvent.click(screen.getByRole("button", { name: /All openings/ }));
  reloadWithNewData(view);
  expect(scrollIntoView).not.toHaveBeenCalled();
});

it("does not scroll on background refreshes", () => {
  const view = render(<ScreeningCatalog />);
  placeResults(window.innerHeight + 200);
  reloadWithNewData(view);
  expect(scrollIntoView).not.toHaveBeenCalled();
});

it("lets the page scroll past the openings list", () => {
  render(<ScreeningCatalog />);
  const list = screen.getByRole("region", { name: "Job openings" }).querySelector("div");
  expect(list?.className).not.toContain("overscroll-contain");
});
