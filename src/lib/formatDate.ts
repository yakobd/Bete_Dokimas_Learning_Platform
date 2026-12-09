// Bilingual date formatting for the whole app.
// Amharic shows the Ethiopian date only: "ጥር 16፣ 2019 ዓ.ም."
// English shows Gregorian, then Ethiopian: "24 Jan 2027 · Tir 16, 2019 E.C."
// Instants are always shown in Addis Ababa time (see ethiopianCalendar.ts).

import {
  ETHIOPIAN_MONTHS_AM,
  ETHIOPIAN_MONTHS_EN,
  addisCalendarDate,
  gregorianToEthiopian,
  parseCalendarDate,
  type CalendarDate,
} from "./ethiopianCalendar";

export type AppLocale = "am" | "en";

const GREGORIAN_MONTHS_EN_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

// Our own month names, not Intl's: Intl's short English months differ between
// Node/ICU versions ("Sep" vs "Sept"), and the server and browsers vary.
function formatGregorianEn(g: CalendarDate): string {
  return `${g.day} ${GREGORIAN_MONTHS_EN_SHORT[g.month - 1]} ${g.year}`;
}

export function formatEthiopian(eth: CalendarDate, locale: AppLocale): string {
  return locale === "am"
    ? `${ETHIOPIAN_MONTHS_AM[eth.month - 1]} ${eth.day}፣ ${eth.year} ዓ.ም.`
    : `${ETHIOPIAN_MONTHS_EN[eth.month - 1]} ${eth.day}, ${eth.year} E.C.`;
}

/** Formats a timestamp (an instant), as seen in Addis Ababa. */
export function formatDate(instant: Date | string, locale: AppLocale): string {
  const g = addisCalendarDate(instant);
  const eth = formatEthiopian(gregorianToEthiopian(g.year, g.month, g.day), locale);
  return locale === "am" ? eth : `${formatGregorianEn(g)} · ${eth}`;
}

/** Formats a date-only value ("YYYY-MM-DD"), such as a wedding date. */
export function formatCalendarDate(value: string, locale: AppLocale): string {
  const g = parseCalendarDate(value);
  const eth = formatEthiopian(gregorianToEthiopian(g.year, g.month, g.day), locale);
  return locale === "am" ? eth : `${formatGregorianEn(g)} · ${eth}`;
}
