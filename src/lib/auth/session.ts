import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { isStaffRole, type StaffRole } from "./roles";

export type CurrentUser = {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  preferredLocale: "am" | "en";
  coupleId: string | null;
  roles: StaffRole[];
};

/**
 * The signed-in person, checked with the Auth server (getUser, never
 * getSession), plus their profile and roles. Cached for one request, so the
 * header and the page share one lookup. Returns null for visitors.
 *
 * This decides what to show. What people can actually read or change is
 * decided by Row Level Security in the database.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  if (!hasSupabaseEnv()) return null;

  // Visitors without an auth cookie cannot be signed in: skip the network call.
  const cookieStore = await cookies();
  const hasAuthCookie = cookieStore
    .getAll()
    .some(({ name }) => name.startsWith("sb-") && name.includes("-auth-token"));
  if (!hasAuthCookie) return null;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [profileResult, rolesResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, phone, preferred_locale, couple_id, email")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", user.id),
  ]);

  const profile = profileResult.data as {
    full_name: string;
    phone: string;
    preferred_locale: string;
    couple_id: string | null;
    email: string | null;
  } | null;
  const roles = ((rolesResult.data ?? []) as { role: unknown }[])
    .map((row) => row.role)
    .filter(isStaffRole);

  return {
    id: user.id,
    email: profile?.email ?? user.email ?? "",
    fullName: profile?.full_name ?? "",
    phone: profile?.phone ?? "",
    preferredLocale: profile?.preferred_locale === "en" ? "en" : "am",
    coupleId: profile?.couple_id ?? null,
    roles,
  };
});
