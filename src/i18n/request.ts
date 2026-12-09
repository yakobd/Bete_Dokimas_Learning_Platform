import { headers } from "next/headers";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";

// Pages under /am and /en get their language from the URL. The /auth/
// pages (email links) sit outside that prefix; the proxy passes their
// language in a request header instead.
const AUTH_LOCALE_HEADER = "x-bd-auth-locale";

export default getRequestConfig(async ({ requestLocale }) => {
  let requested = await requestLocale;
  if (!requested) {
    requested = (await headers()).get(AUTH_LOCALE_HEADER) ?? undefined;
  }
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;

  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
    timeZone: "Africa/Addis_Ababa",
  };
});
