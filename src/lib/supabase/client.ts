import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseAnonKey, getSupabaseUrl } from "./env";

// For Client Components. The session lives in cookies, kept in sync with the
// server by src/proxy.ts.
//
// detectSessionInUrl: false. Email security scanners open links in incoming
// mail with a real browser before the person clicks. With automatic
// detection on, that visit silently uses up the one-time code in a
// confirmation or password-reset link (the couples platform hit exactly this
// as "otp_expired" on first click). Pages that need a code from the URL
// exchange it themselves, only after the person presses a button.
export function createSupabaseBrowserClient() {
  return createBrowserClient(getSupabaseUrl(), getSupabaseAnonKey(), {
    auth: { detectSessionInUrl: false },
  });
}
