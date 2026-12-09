import { describe, expect, it } from "vitest";
import {
  ethiopianMonthLength,
  ethiopianToGregorian,
  gregorianToEthiopian,
  gregorianToJdn,
  instantToEthiopian,
  calendarDateToEthiopian,
  isEthiopianLeapYear,
  isValidEthiopianDate,
  jdnToEthiopian,
  jdnToGregorian,
} from "./ethiopianCalendar";

const eth = (year: number, month: number, day: number) => ({ year, month, day });

describe("known dates", () => {
  it.each([
    // Ethiopian New Year: 11 September, or 12 September in the Gregorian
    // year before a Gregorian leap year.
    [[2023, 9, 12], eth(2016, 1, 1)],
    [[2024, 9, 11], eth(2017, 1, 1)],
    [[2025, 9, 11], eth(2018, 1, 1)],
    [[2026, 9, 11], eth(2019, 1, 1)],
    [[2027, 9, 12], eth(2020, 1, 1)],
    // Pagume 6 exists only in Ethiopian leap years (2015, 2019).
    [[2023, 9, 11], eth(2015, 13, 6)],
    [[2027, 9, 11], eth(2019, 13, 6)],
    // Pagume 5 is the last day of a common year (2018).
    [[2026, 9, 10], eth(2018, 13, 5)],
    // Genna (Ethiopian Christmas), Tahsas 29.
    [[2026, 1, 7], eth(2018, 4, 29)],
    // Adwa Victory Day, Yekatit 23, including a Gregorian leap year.
    [[2024, 3, 2], eth(2016, 6, 23)],
    [[2026, 3, 2], eth(2018, 6, 23)],
    // The prototype's sample wedding date.
    [[2027, 1, 24], eth(2019, 5, 16)],
    // Gregorian leap day.
    [[2024, 2, 29], eth(2016, 6, 21)],
  ] as const)("%j is %j", ([y, m, d], expected) => {
    expect(gregorianToEthiopian(y, m, d)).toEqual(expected);
    expect(ethiopianToGregorian(expected.year, expected.month, expected.day)).toEqual({
      year: y,
      month: m,
      day: d,
    });
  });
});

describe("leap years and month lengths", () => {
  it("marks years where year % 4 === 3 as leap years", () => {
    expect(isEthiopianLeapYear(2015)).toBe(true);
    expect(isEthiopianLeapYear(2019)).toBe(true);
    expect(isEthiopianLeapYear(2016)).toBe(false);
    expect(isEthiopianLeapYear(2018)).toBe(false);
  });

  it("gives Pagume 5 or 6 days and every other month 30", () => {
    expect(ethiopianMonthLength(2018, 13)).toBe(5);
    expect(ethiopianMonthLength(2019, 13)).toBe(6);
    expect(ethiopianMonthLength(2018, 1)).toBe(30);
  });

  it("validates dates", () => {
    expect(isValidEthiopianDate(2019, 13, 6)).toBe(true);
    expect(isValidEthiopianDate(2018, 13, 6)).toBe(false);
    expect(isValidEthiopianDate(2018, 14, 1)).toBe(false);
    expect(isValidEthiopianDate(2018, 1, 31)).toBe(false);
  });
});

describe("every day from 1900 to 2100", () => {
  const start = gregorianToJdn(1900, 1, 1);
  const end = gregorianToJdn(2100, 12, 31);

  it("round-trips and advances exactly one Ethiopian day at a time", () => {
    // Collects problems instead of asserting ~73,000 times, which is slow.
    const problems: string[] = [];
    const same = (a: { year: number; month: number; day: number }, b: typeof a) =>
      a.year === b.year && a.month === b.month && a.day === b.day;

    let previous = jdnToEthiopian(start - 1);
    let days = 0;
    for (let jdn = start; jdn <= end; jdn++) {
      days++;
      const g = jdnToGregorian(jdn);
      if (gregorianToJdn(g.year, g.month, g.day) !== jdn) problems.push(`Gregorian round-trip failed at JDN ${jdn}`);

      const e = gregorianToEthiopian(g.year, g.month, g.day);
      if (!isValidEthiopianDate(e.year, e.month, e.day)) problems.push(`Invalid Ethiopian date at ${JSON.stringify(g)}`);
      if (!same(ethiopianToGregorian(e.year, e.month, e.day), g)) problems.push(`Ethiopian round-trip failed at ${JSON.stringify(g)}`);

      const lastDayOfMonth = previous.day === ethiopianMonthLength(previous.year, previous.month);
      const expected = !lastDayOfMonth
        ? eth(previous.year, previous.month, previous.day + 1)
        : previous.month < 13
          ? eth(previous.year, previous.month + 1, 1)
          : eth(previous.year + 1, 1, 1);
      if (!same(e, expected)) problems.push(`Day after ${JSON.stringify(previous)} was ${JSON.stringify(e)}`);
      previous = e;
    }

    expect(days).toBeGreaterThan(73_000);
    expect(problems.slice(0, 5)).toEqual([]);
  });
});

describe("time zone: instants are read in Addis Ababa time (UTC+3)", () => {
  it("22:30 UTC on 10 Sept 2026 is already New Year (Meskerem 1) in Addis", () => {
    expect(instantToEthiopian("2026-09-10T21:00:00Z")).toEqual(eth(2019, 1, 1));
    expect(instantToEthiopian("2026-09-10T22:30:00Z")).toEqual(eth(2019, 1, 1));
  });

  it("20:59 UTC on 10 Sept 2026 is still Pagume 5 in Addis", () => {
    expect(instantToEthiopian("2026-09-10T20:59:59Z")).toEqual(eth(2018, 13, 5));
  });

  it("accepts Date objects as well as strings", () => {
    expect(instantToEthiopian(new Date("2027-01-24T09:00:00Z"))).toEqual(eth(2019, 5, 16));
  });

  it("rejects invalid input", () => {
    expect(() => instantToEthiopian("not a date")).toThrow(RangeError);
  });
});

describe("date-only values ignore time zones", () => {
  it("converts a wedding date stored as YYYY-MM-DD", () => {
    expect(calendarDateToEthiopian("2027-01-24")).toEqual(eth(2019, 5, 16));
  });

  it("rejects other formats", () => {
    expect(() => calendarDateToEthiopian("24/01/2027")).toThrow(RangeError);
  });
});
