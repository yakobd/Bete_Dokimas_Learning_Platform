import { defineRouting } from "next-intl/routing";

// Amharic is the default and first-class language. Every page lives under
// /am/... or /en/... (same "always" prefix as the other Bete Dokimas sites).
export const routing = defineRouting({
  locales: ["am", "en"],
  defaultLocale: "am",
  localePrefix: "always",
});

export type Locale = (typeof routing.locales)[number];
