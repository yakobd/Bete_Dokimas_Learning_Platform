// Ethiopian (Ge'ez) calendar conversion and formatting.
//
// Ported from the approved prototype's toEth(), which Jacob verified against
// known dates. Both directions go through the Julian Day Number (JDN), using
// the Amete Mihret epoch offset 1723856 (the Beyene-Kudlek algorithm).
//
// The Ethiopian year has 12 months of 30 days, plus Pagume with 5 days,
// or 6 days in a leap year (year % 4 === 3).
//
// Time zones: a timestamp (timestamptz from the database) is an instant, and
// the calendar day it falls on depends on where you stand. This platform
// always uses Addis Ababa time, so 22:30 UTC on 10 September is already
// 11 September in Addis. The server runs in UTC, so we never rely on the
// machine's local time zone. Date-only values (e.g. a wedding date stored as
// `date`) carry no time zone and are converted as plain calendar dates.

export const ADDIS_TIME_ZONE = "Africa/Addis_Ababa";

const JD_EPOCH_OFFSET_AMETE_MIHRET = 1723856;

export interface CalendarDate {
  year: number;
  month: number; // 1-12 (Gregorian) or 1-13 (Ethiopian; 13 = Pagume)
  day: number;
}

export const ETHIOPIAN_MONTHS_AM = [
  "መስከረም",
  "ጥቅምት",
  "ኅዳር",
  "ታኅሣሥ",
  "ጥር",
  "የካቲት",
  "መጋቢት",
  "ሚያዝያ",
  "ግንቦት",
  "ሰኔ",
  "ሐምሌ",
  "ነሐሴ",
  "ጳጉሜ",
] as const;

export const ETHIOPIAN_MONTHS_EN = [
  "Meskerem",
  "Tikimt",
  "Hidar",
  "Tahsas",
  "Tir",
  "Yekatit",
  "Megabit",
  "Miyazya",
  "Ginbot",
  "Sene",
  "Hamle",
  "Nehase",
  "Pagume",
] as const;

export function isEthiopianLeapYear(year: number): boolean {
  return ((year % 4) + 4) % 4 === 3;
}

export function ethiopianMonthLength(year: number, month: number): number {
  if (month < 13) return 30;
  return isEthiopianLeapYear(year) ? 6 : 5;
}

export function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

export function jdnToGregorian(jdn: number): CalendarDate {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  return {
    day: e - Math.floor((153 * m + 2) / 5) + 1,
    month: m + 3 - 12 * Math.floor(m / 10),
    year: 100 * b + d - 4800 + Math.floor(m / 10),
  };
}

export function jdnToEthiopian(jdn: number): CalendarDate {
  const r = (jdn - JD_EPOCH_OFFSET_AMETE_MIHRET) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  return {
    year:
      4 * Math.floor((jdn - JD_EPOCH_OFFSET_AMETE_MIHRET) / 1461) +
      Math.floor(r / 365) -
      Math.floor(r / 1460),
    month: Math.floor(n / 30) + 1,
    day: (n % 30) + 1,
  };
}

export function ethiopianToJdn(year: number, month: number, day: number): number {
  return (
    JD_EPOCH_OFFSET_AMETE_MIHRET +
    365 +
    365 * (year - 1) +
    Math.floor(year / 4) +
    30 * month +
    day -
    31
  );
}

export function gregorianToEthiopian(year: number, month: number, day: number): CalendarDate {
  return jdnToEthiopian(gregorianToJdn(year, month, day));
}

export function ethiopianToGregorian(year: number, month: number, day: number): CalendarDate {
  return jdnToGregorian(ethiopianToJdn(year, month, day));
}

export function isValidEthiopianDate(year: number, month: number, day: number): boolean {
  return (
    Number.isInteger(year) &&
    Number.isInteger(month) &&
    Number.isInteger(day) &&
    year >= 1 &&
    month >= 1 &&
    month <= 13 &&
    day >= 1 &&
    day <= ethiopianMonthLength(year, month)
  );
}

const addisPartsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: ADDIS_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The Gregorian calendar day an instant falls on in Addis Ababa. */
export function addisCalendarDate(instant: Date | string): CalendarDate {
  const date = typeof instant === "string" ? new Date(instant) : instant;
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Invalid date: ${String(instant)}`);
  }
  const parts = addisPartsFormatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

/** Parses a date-only value such as "2027-01-24" (a Postgres `date`). */
export function parseCalendarDate(value: string): CalendarDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new RangeError(`Expected YYYY-MM-DD, got: ${value}`);
  }
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

/** Ethiopian date of an instant (timestamp), as seen in Addis Ababa. */
export function instantToEthiopian(instant: Date | string): CalendarDate {
  const g = addisCalendarDate(instant);
  return gregorianToEthiopian(g.year, g.month, g.day);
}

/** Ethiopian date of a date-only value ("YYYY-MM-DD"). */
export function calendarDateToEthiopian(value: string): CalendarDate {
  const g = parseCalendarDate(value);
  return gregorianToEthiopian(g.year, g.month, g.day);
}
