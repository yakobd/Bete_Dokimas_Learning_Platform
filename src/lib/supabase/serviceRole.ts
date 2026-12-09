import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseUrl } from "./env";

// NEVER import this from a Client Component ("server-only" makes the build
// fail if you do). The service-role key bypasses Row Level Security
// entirely, so every caller is responsible for its own checks. Use it only
// for things the normal client cannot do, such as the Auth admin API
// (inviting staff by email).
export function createSupabaseServiceRoleClient() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY. Add it to .env.local (see .env.example).");
  }
  return createClient(getSupabaseUrl(), serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
