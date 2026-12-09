-- 0002_content.sql
-- Course catalogue and lesson content (Phase 2).
--
-- Run in the Supabase SQL editor after 0001. Safe to run more than once.
-- Then run supabase/tests/verify_0002_content.sql and check every row says PASS.
--
-- Two kinds of tables:
--
--   Public outline (visitors see what is published):
--     course_types   cards such as "Pre-marriage teaching"
--     instructors    one card per teacher, optionally linked to a teacher account
--     courses        one instructor's offering inside a course type
--     phases         sections of a course
--     lessons        titles and durations only
--
--   Gated content (nobody but staff until Phase 3 adds approved access):
--     lesson_content  YouTube video ID and notes
--     lesson_files    attachments (files in the private lesson-files bucket)
--     exercises       multiple-choice questions and options
--     exercise_keys   the correct answers: staff only, never students
--     assignments     the assignment prompt of a lesson
--
--   course_teachers  which teacher accounts teach which course (super admin sets it)
--
-- Rules enforced here:
--   - Visitors see only published course types, courses and lessons.
--   - Video IDs and notes are never in the outline tables.
--   - Teachers read everything in the courses they teach (drafts included) and
--     cannot change anything. Admins write content. Only a super admin assigns
--     teachers to courses.
--   - Every content change and every publish writes an audit_log row.

-- ============================================================================
-- Tables
-- ============================================================================

create table if not exists public.course_types (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  icon text not null default 'book',
  title_am text not null,
  title_en text not null,
  description_am text not null default '',
  description_en text not null default '',
  position integer not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint course_types_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

create table if not exists public.instructors (
  id uuid primary key default gen_random_uuid(),
  -- The teacher's account, if they have one (for their teacher dashboard).
  user_id uuid references auth.users (id) on delete set null,
  name_am text not null,
  name_en text not null,
  role_am text not null default '',
  role_en text not null default '',
  bio_am text not null default '',
  bio_en text not null default '',
  -- Path inside the public-media bucket.
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  type_id uuid not null references public.course_types (id) on delete restrict,
  instructor_id uuid not null references public.instructors (id) on delete restrict,
  slug text not null unique,
  title_am text not null,
  title_en text not null,
  summary_am text not null default '',
  summary_en text not null default '',
  about_am text not null default '',
  about_en text not null default '',
  -- "What you will learn" points, same count in both languages.
  outcomes_am text[] not null default '{}',
  outcomes_en text[] not null default '{}',
  -- Path inside the public-media bucket.
  cover_path text,
  -- Lessons open one after another (the default) or in any order.
  sequential boolean not null default true,
  position integer not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint courses_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

create index if not exists courses_type_id_idx on public.courses (type_id);
create index if not exists courses_instructor_id_idx on public.courses (instructor_id);

create table if not exists public.phases (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  title_am text not null,
  title_en text not null,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists phases_course_id_idx on public.phases (course_id);

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  phase_id uuid not null references public.phases (id) on delete cascade,
  -- Copied from the phase by a trigger, so access checks need no join.
  course_id uuid not null references public.courses (id) on delete cascade,
  title_am text not null,
  title_en text not null,
  duration_seconds integer not null default 0,
  position integer not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lessons_duration_check check (duration_seconds >= 0)
);

create index if not exists lessons_phase_id_idx on public.lessons (phase_id);
create index if not exists lessons_course_id_idx on public.lessons (course_id);

create table if not exists public.lesson_content (
  lesson_id uuid primary key references public.lessons (id) on delete cascade,
  video_id text,
  notes_am text not null default '',
  notes_en text not null default '',
  updated_at timestamptz not null default now(),
  constraint lesson_content_video_id_format check (video_id is null or video_id ~ '^[A-Za-z0-9_-]{11}$')
);

create table if not exists public.lesson_files (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  name text not null,
  -- "<lesson_id>/<file name>" inside the private lesson-files bucket.
  storage_path text not null unique,
  size_bytes bigint,
  mime_type text,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  constraint lesson_files_path_in_lesson check (storage_path like lesson_id::text || '/_%')
);

create index if not exists lesson_files_lesson_id_idx on public.lesson_files (lesson_id);

create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  question_am text not null,
  question_en text not null,
  -- [{"am": "...", "en": "..."}, ...], 2 to 6 options.
  options jsonb not null,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exercises_options_shape check (
    jsonb_typeof(options) = 'array'
    and jsonb_array_length(options) between 2 and 6
    and not jsonb_path_exists(options,
      '$[*] ? (!exists(@.am) || !exists(@.en) || @.am.type() != "string" || @.en.type() != "string")')
  )
);

create index if not exists exercises_lesson_id_idx on public.exercises (lesson_id);

create table if not exists public.exercise_keys (
  exercise_id uuid primary key references public.exercises (id) on delete cascade,
  correct_index integer not null,
  constraint exercise_keys_index_check check (correct_index >= 0)
);

create table if not exists public.assignments (
  lesson_id uuid primary key references public.lessons (id) on delete cascade,
  prompt_am text not null,
  prompt_en text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.course_teachers (
  course_id uuid not null references public.courses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  assigned_by uuid references auth.users (id) on delete set null,
  assigned_at timestamptz not null default now(),
  primary key (course_id, user_id)
);

create index if not exists course_teachers_user_id_idx on public.course_teachers (user_id);

alter table public.course_types enable row level security;
alter table public.instructors enable row level security;
alter table public.courses enable row level security;
alter table public.phases enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_content enable row level security;
alter table public.lesson_files enable row level security;
alter table public.exercises enable row level security;
alter table public.exercise_keys enable row level security;
alter table public.assignments enable row level security;
alter table public.course_teachers enable row level security;

-- ============================================================================
-- Table privileges (RLS then decides which rows)
-- ============================================================================

revoke all on
  public.course_types, public.instructors, public.courses, public.phases, public.lessons,
  public.lesson_content, public.lesson_files, public.exercises, public.exercise_keys,
  public.assignments, public.course_teachers
from anon, authenticated;

-- Visitors read the public outline only.
grant select on public.course_types, public.instructors, public.courses, public.phases, public.lessons to anon;

grant select, insert, update, delete on
  public.course_types, public.instructors, public.courses, public.phases, public.lessons,
  public.lesson_content, public.lesson_files, public.exercises, public.exercise_keys,
  public.assignments, public.course_teachers
to authenticated;

-- ============================================================================
-- Access helpers
-- ============================================================================

-- Does the current user teach this course? Needs both the assignment and a
-- current teacher role, so revoking the role cuts access at once.
create or replace function public.teaches(p_course uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.course_teachers ct
    join public.user_roles r on r.user_id = ct.user_id and r.role = 'teacher'
    where ct.course_id = p_course and ct.user_id = (select auth.uid())
  );
$$;

-- May the current user study this course? Phase 2: staff only.
-- Phase 3 replaces this to add students whose access is approved.
create or replace function public.has_access(p_course uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin() or public.teaches(p_course);
$$;

-- May the current user read this lesson's gated content (video, notes,
-- exercises, assignment, files)? Staff always; others only for published
-- lessons of published courses they have access to.
create or replace function public.can_read_lesson(p_lesson uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.lessons l
    join public.courses c on c.id = l.course_id
    where l.id = p_lesson
      and (
        public.is_admin()
        or public.teaches(c.id)
        or (public.has_access(c.id) and l.published and c.published)
      )
  );
$$;

-- Teachers of the lesson's course and admins (for exercise answers).
create or replace function public.is_lesson_staff(p_lesson uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin() or exists (
    select 1 from public.lessons l
    where l.id = p_lesson and public.teaches(l.course_id)
  );
$$;

-- '...' to uuid, or null if it is not a uuid (used for storage paths).
create or replace function public.try_uuid(p_text text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then p_text::uuid
    else null
  end;
$$;

-- ============================================================================
-- Policies: public outline
-- Visitors (anon) never call the role helpers: they cannot run them.
-- ============================================================================

drop policy if exists course_types_select_anon on public.course_types;
create policy course_types_select_anon on public.course_types
  for select to anon
  using (published);

drop policy if exists course_types_select_auth on public.course_types;
create policy course_types_select_auth on public.course_types
  for select to authenticated
  using (published or (select public.is_admin()));

drop policy if exists courses_select_anon on public.courses;
create policy courses_select_anon on public.courses
  for select to anon
  using (
    published
    and exists (select 1 from public.course_types t where t.id = courses.type_id and t.published)
  );

drop policy if exists courses_select_auth on public.courses;
create policy courses_select_auth on public.courses
  for select to authenticated
  using (
    (published and exists (select 1 from public.course_types t where t.id = courses.type_id and t.published))
    or (select public.is_admin())
    or public.teaches(id)
  );

-- An instructor card is public once one of their courses is.
drop policy if exists instructors_select_anon on public.instructors;
create policy instructors_select_anon on public.instructors
  for select to anon
  using (exists (select 1 from public.courses c where c.instructor_id = instructors.id));

drop policy if exists instructors_select_auth on public.instructors;
create policy instructors_select_auth on public.instructors
  for select to authenticated
  using (
    exists (select 1 from public.courses c where c.instructor_id = instructors.id)
    or user_id = (select auth.uid())
    or (select public.is_admin())
  );

-- Phases follow their course (the course's own policy filters it).
drop policy if exists phases_select on public.phases;
create policy phases_select on public.phases
  for select to anon, authenticated
  using (exists (select 1 from public.courses c where c.id = phases.course_id));

drop policy if exists lessons_select_anon on public.lessons;
create policy lessons_select_anon on public.lessons
  for select to anon
  using (published and exists (select 1 from public.courses c where c.id = lessons.course_id and c.published));

drop policy if exists lessons_select_auth on public.lessons;
create policy lessons_select_auth on public.lessons
  for select to authenticated
  using (
    (published and exists (select 1 from public.courses c where c.id = lessons.course_id and c.published))
    or (select public.is_admin())
    or public.teaches(course_id)
  );

-- ============================================================================
-- Policies: gated content (signed-in only)
-- ============================================================================

drop policy if exists lesson_content_select on public.lesson_content;
create policy lesson_content_select on public.lesson_content
  for select to authenticated
  using (public.can_read_lesson(lesson_id));

drop policy if exists lesson_files_select on public.lesson_files;
create policy lesson_files_select on public.lesson_files
  for select to authenticated
  using (public.can_read_lesson(lesson_id));

drop policy if exists exercises_select on public.exercises;
create policy exercises_select on public.exercises
  for select to authenticated
  using (public.can_read_lesson(lesson_id));

drop policy if exists assignments_select on public.assignments;
create policy assignments_select on public.assignments
  for select to authenticated
  using (public.can_read_lesson(lesson_id));

drop policy if exists exercise_keys_select on public.exercise_keys;
create policy exercise_keys_select on public.exercise_keys
  for select to authenticated
  using (public.is_lesson_staff((select e.lesson_id from public.exercises e where e.id = exercise_keys.exercise_id)));

drop policy if exists course_teachers_select on public.course_teachers;
create policy course_teachers_select on public.course_teachers
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- ============================================================================
-- Policies: writes. Admins write content; only a super admin assigns teachers.
-- ============================================================================

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'course_types', 'instructors', 'courses', 'phases', 'lessons',
    'lesson_content', 'lesson_files', 'exercises', 'exercise_keys', 'assignments'
  ] loop
    execute format('drop policy if exists %I on public.%I', v_table || '_admin_insert', v_table);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select public.is_admin()))',
      v_table || '_admin_insert', v_table);
    execute format('drop policy if exists %I on public.%I', v_table || '_admin_update', v_table);
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))',
      v_table || '_admin_update', v_table);
    execute format('drop policy if exists %I on public.%I', v_table || '_admin_delete', v_table);
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select public.is_admin()))',
      v_table || '_admin_delete', v_table);
  end loop;
end $$;

drop policy if exists course_teachers_super_insert on public.course_teachers;
create policy course_teachers_super_insert on public.course_teachers
  for insert to authenticated
  with check (
    (select public.is_super_admin())
    and exists (select 1 from public.user_roles r where r.user_id = course_teachers.user_id and r.role = 'teacher')
  );

drop policy if exists course_teachers_super_delete on public.course_teachers;
create policy course_teachers_super_delete on public.course_teachers
  for delete to authenticated
  using ((select public.is_super_admin()));

-- ============================================================================
-- Triggers
-- ============================================================================

-- A lesson always belongs to its phase's course.
create or replace function public.lessons_set_course()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select p.course_id into new.course_id from public.phases p where p.id = new.phase_id;
  if new.course_id is null then
    raise exception 'phase_not_found';
  end if;
  return new;
end;
$$;

drop trigger if exists lessons_set_course on public.lessons;
create trigger lessons_set_course
  before insert or update of phase_id, course_id on public.lessons
  for each row execute function public.lessons_set_course();

-- An answer must point at one of the exercise's options.
create or replace function public.exercise_keys_check_index()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  select jsonb_array_length(e.options) into v_count from public.exercises e where e.id = new.exercise_id;
  if v_count is null or new.correct_index >= v_count then
    raise exception 'answer_out_of_range';
  end if;
  return new;
end;
$$;

drop trigger if exists exercise_keys_check_index on public.exercise_keys;
create trigger exercise_keys_check_index
  before insert or update on public.exercise_keys
  for each row execute function public.exercise_keys_check_index();

-- Fewer options must not leave the answer pointing past the end.
create or replace function public.exercises_check_key()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.exercise_keys k
    where k.exercise_id = new.id and k.correct_index >= jsonb_array_length(new.options)
  ) then
    raise exception 'answer_out_of_range';
  end if;
  return new;
end;
$$;

drop trigger if exists exercises_check_key on public.exercises;
create trigger exercises_check_key
  before update of options on public.exercises
  for each row execute function public.exercises_check_key();

-- updated_at on every edit (set_updated_at() comes from 0001).
do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'course_types', 'instructors', 'courses', 'phases', 'lessons',
    'lesson_content', 'exercises', 'assignments'
  ] loop
    execute format('drop trigger if exists %I on public.%I', v_table || '_set_updated_at', v_table);
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
      v_table || '_set_updated_at', v_table);
  end loop;
end $$;

-- One audit_log row per content change. Publishing and unpublishing get their
-- own action names ("courses.published") so they are easy to find.
create or replace function public.audit_content_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  v_old jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else null end;
  v_action text := tg_table_name || '.' || lower(tg_op);
  v_target text := coalesce(v_row ->> 'id', v_row ->> 'lesson_id', v_row ->> 'exercise_id', v_row ->> 'course_id');
  v_details jsonb := '{}'::jsonb;
begin
  if tg_op = 'UPDATE' and v_row ? 'published'
     and (v_row ->> 'published') is distinct from (v_old ->> 'published') then
    v_action := tg_table_name || case when (v_row ->> 'published')::boolean then '.published' else '.unpublished' end;
  end if;

  if v_row ? 'title_en' then
    v_details := jsonb_build_object('title', v_row ->> 'title_en');
  elsif v_row ? 'name_en' then
    v_details := jsonb_build_object('title', v_row ->> 'name_en');
  elsif v_row ? 'name' then
    v_details := jsonb_build_object('title', v_row ->> 'name');
  end if;
  if tg_table_name = 'course_teachers' then
    v_details := jsonb_build_object('course_id', v_row ->> 'course_id', 'user_id', v_row ->> 'user_id');
  end if;

  perform public.write_audit((select auth.uid()), v_action, tg_table_name, v_target, v_details);
  return null;
end;
$$;

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'course_types', 'instructors', 'courses', 'phases', 'lessons',
    'lesson_content', 'lesson_files', 'exercises', 'exercise_keys', 'assignments', 'course_teachers'
  ] loop
    execute format('drop trigger if exists %I on public.%I', v_table || '_audit', v_table);
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_content_change()',
      v_table || '_audit', v_table);
  end loop;
end $$;

-- ============================================================================
-- Storage buckets and their policies
--   public-media   covers and instructor photos: anyone can view, admins upload
--   lesson-files   private: files live under "<lesson_id>/...", readable by
--                  whoever may read that lesson
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('public-media', 'public-media', true, 5242880,
    array['image/jpeg', 'image/png', 'image/webp']),
  ('lesson-files', 'lesson-files', false, 20971520,
    array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'audio/mpeg', 'audio/mp4'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists learn_public_media_admin_select on storage.objects;
create policy learn_public_media_admin_select on storage.objects
  for select to authenticated
  using (bucket_id = 'public-media' and (select public.is_admin()));

drop policy if exists learn_public_media_admin_insert on storage.objects;
create policy learn_public_media_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'public-media' and (select public.is_admin()));

drop policy if exists learn_public_media_admin_update on storage.objects;
create policy learn_public_media_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'public-media' and (select public.is_admin()))
  with check (bucket_id = 'public-media' and (select public.is_admin()));

drop policy if exists learn_public_media_admin_delete on storage.objects;
create policy learn_public_media_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'public-media' and (select public.is_admin()));

drop policy if exists learn_lesson_files_select on storage.objects;
create policy learn_lesson_files_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'lesson-files'
    and public.can_read_lesson(public.try_uuid((storage.foldername(name))[1]))
  );

drop policy if exists learn_lesson_files_admin_insert on storage.objects;
create policy learn_lesson_files_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'lesson-files' and (select public.is_admin()));

drop policy if exists learn_lesson_files_admin_update on storage.objects;
create policy learn_lesson_files_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'lesson-files' and (select public.is_admin()))
  with check (bucket_id = 'lesson-files' and (select public.is_admin()));

drop policy if exists learn_lesson_files_admin_delete on storage.objects;
create policy learn_lesson_files_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'lesson-files' and (select public.is_admin()));

-- ============================================================================
-- Function privileges
-- ============================================================================

revoke all on function
  public.teaches(uuid),
  public.has_access(uuid),
  public.can_read_lesson(uuid),
  public.is_lesson_staff(uuid),
  public.try_uuid(text),
  public.lessons_set_course(),
  public.exercise_keys_check_index(),
  public.exercises_check_key(),
  public.audit_content_change()
from public, anon, authenticated;

grant execute on function
  public.teaches(uuid),
  public.has_access(uuid),
  public.can_read_lesson(uuid),
  public.is_lesson_staff(uuid),
  public.try_uuid(text)
to authenticated;
