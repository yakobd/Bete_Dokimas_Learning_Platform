import { describe, expect, it } from "vitest";
import { formatCalendarDate, formatDate } from "./formatDate";

describe("formatDate (instants)", () => {
  it("shows only the Ethiopian date in Amharic", () => {
    expect(formatDate("2027-01-24T09:00:00Z", "am")).toBe("ጥር 16፣ 2019 ዓ.ም.");
  });

  it("shows Gregorian then Ethiopian in English", () => {
    expect(formatDate("2027-01-24T09:00:00Z", "en")).toBe("24 Jan 2027 · Tir 16, 2019 E.C.");
  });

  it("uses Addis Ababa time for both calendars", () => {
    // 22:30 UTC on 10 Sept is 01:30 on 11 Sept in Addis.
    expect(formatDate("2026-09-10T22:30:00Z", "en")).toBe(
      "11 Sep 2026 · Meskerem 1, 2019 E.C.",
    );
    expect(formatDate("2026-09-10T22:30:00Z", "am")).toBe("መስከረም 1፣ 2019 ዓ.ም.");
  });

  it("names Pagume correctly", () => {
    expect(formatDate("2027-09-11T09:00:00Z", "am")).toBe("ጳጉሜ 6፣ 2019 ዓ.ም.");
  });
});

describe("formatCalendarDate (date-only values)", () => {
  it("formats a wedding date in both languages", () => {
    expect(formatCalendarDate("2027-01-24", "am")).toBe("ጥር 16፣ 2019 ዓ.ም.");
    expect(formatCalendarDate("2027-01-24", "en")).toBe("24 Jan 2027 · Tir 16, 2019 E.C.");
  });
});
