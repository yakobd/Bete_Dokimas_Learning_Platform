-- 0003_instructor_columns.sql
-- Visitors (not signed in) can no longer read instructors.user_id, the
-- account a teacher's card is linked to (decision 18). Every other column
-- stays readable, and the rows they see are unchanged (published only).
--
-- Run in the Supabase SQL editor after 0002. Safe to run more than once.
-- Then run supabase/tests/verify_0003_instructor_columns.sql.

revoke select on public.instructors from anon;

grant select (id, name_am, name_en, role_am, role_en, bio_am, bio_en, photo_path, created_at, updated_at)
  on public.instructors to anon;
