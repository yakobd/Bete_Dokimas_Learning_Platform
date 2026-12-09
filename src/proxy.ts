import { NextResponse, type NextRequest } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { createServerClient } from "@supabase/ssr";
import { routing } from "@/i18n/routing";
import { getSupabaseAnonKey, getSupabaseUrl, hasSupabaseEnv } from "@/lib/supabase/env";

// Next.js 16 "proxy" (formerly middleware). Two jobs:
//
// 1. Language routing: sends / to /am and keeps every page under /am or /en.
//    Paths under /auth/ are left alone. Supabase's confirmation and
//    password-reset emails link to /auth/... with a one-time code in the
//    query string, and a locale redirect could drop that code (a lesson
//    from the couples platform).
//
// 2. Session refresh: keeps the Supabase auth cookie fresh, because Server
//    Components can read cookies but not write them. Skipped for visitors
//    without an auth cookie, so anonymous page views make no call to
//    Supabase.
const handleI18nRouting = createIntlMiddleware(routing);

// Header that tells /auth/ pages which language to use (read in src/i18n/request.ts).
const AUTH_LOCALE_HEADER = "x-bd-auth-locale";

/** /auth/ pages take their language from ?lang=, then the last language used. */
function authResponse(request: NextRequest) {
  const lang = request.nextUrl.searchParams.get("lang");
  const remembered = request.cookies.get("NEXT_LOCALE")?.value;
  const locale = lang === "am" || lang === "en" ? lang : remembered === "en" ? "en" : "am";
  const headers = new Headers(request.headers);
  headers.set(AUTH_LOCALE_HEADER, locale);
  return NextResponse.next({ request: { headers } });
}

export default async function proxy(request: NextRequest) {
  const response = request.nextUrl.pathname.startsWith("/auth/")
    ? authResponse(request)
    : handleI18nRouting(request);

  const hasAuthCookie = request.cookies
    .getAll()
    .some(({ name }) => name.startsWith("sb-") && name.includes("-auth-token"));

  if (!hasAuthCookie || !hasSupabaseEnv()) {
    return response;
  }

  const supabase = createServerClient(getSupabaseUrl(), getSupabaseAnonKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          request.cookies.set(name, value);
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // Revalidates the session with the Auth server and refreshes it if needed.
  await supabase.auth.getUser();

  return response;
}

export const config = {
  // Everything except API routes, Next internals and files with an extension.
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
