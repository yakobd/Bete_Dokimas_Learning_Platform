import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { getSupabaseAnonKey, getSupabaseUrl } from "./env";

// For Server Components, Server Actions and Route Handlers. Acts as the
// signed-in user, so Row Level Security applies to every query.
//
// Server Components can only read cookies, so setAll fails there; that is
// safe to ignore because src/proxy.ts refreshes the session cookie on each
// request. For access decisions use supabase.auth.getUser() (checked with
// the Auth server), never getSession() (just reads the cookie).
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();

  return createServerClient(getSupabaseUrl(), getSupabaseAnonKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component: the proxy handles the refresh.
        }
      },
    },
  });
}
