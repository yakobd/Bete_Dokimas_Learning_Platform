// Supabase settings from the environment.
//
// These must stay literal `process.env.NEXT_PUBLIC_X` reads: Next.js only
// inlines NEXT_PUBLIC_* values into the browser bundle when it finds that
// exact form at build time (a lesson from the couples platform).
//
// They are read lazily, so pages that never touch Supabase (like the Phase 0
// placeholder) still work before .env.local exists.

export function hasSupabaseEnv(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function getSupabaseUrl(): string {
  const value = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!value) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL. Add it to .env.local (see .env.example).");
  }
  return value;
}

export function getSupabaseAnonKey(): string {
  const value = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!value) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_ANON_KEY. Add it to .env.local (see .env.example).");
  }
  return value;
}
