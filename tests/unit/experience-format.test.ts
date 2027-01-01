import { describe, expect, it } from "vitest";
import { experienceMonths, experienceYears, formatExperience } from "@/lib/locale";

describe("Experience display", () => {
  it.each([
    [0, "0 months"],
    [1, "1 month"],
    [11, "11 months"],
    [12, "1 yr"],
    [13, "1 yr 1 month"],
    [18, "1 yr 6 months"],
    [24, "2 yrs"],
    [25, "2 yrs 1 month"],
    [null, "Unavailable"],
  ])("formats %s documented months", (months, expected) => {
    expect(formatExperience(months)).toBe(expected);
  });

  it("turns years into months without changing any saved value", () => {
    expect([experienceMonths("2"), experienceMonths("2.5"), experienceMonths("0"), experienceMonths("")]).toEqual([24, 30, 0, null]);
    expect([experienceYears(30), experienceYears(0), experienceYears(null)]).toEqual([2.5, 0, ""]);
    for (let months = 0; months <= 960; months++) expect(experienceMonths(String(experienceYears(months)))).toBe(months);
  });
});
