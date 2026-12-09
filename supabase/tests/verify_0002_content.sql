-- verify_0002_content.sql
-- Run AFTER supabase/migrations/0002_content.sql, in the Supabase SQL editor.
--
-- Everything happens inside one transaction that is rolled back at the end,
-- so nothing is saved. Do not change the final `rollback;` to `commit;`.
--
-- The result is one table. Every row should say PASS.
--
-- People in this test (all fake, all rolled back):
--   s1   student
--   t1   teacher of course A
--   t2   teacher of course B
--   t3   assigned to course A but has no teacher role
--   a1   admin
--   sa1  super admin
-- Every token also carries user_metadata {"role": "super_admin"}, which must be ignored.
--
-- Content in this test:
--   type P (published) and type D (draft)
--   course A (type P, published): lesson A1 published, lesson A2 draft
--   course B (type P, published): lesson B1 published
--   course C (type P, draft):     lesson C1 published (hidden, its course is a draft)
--   course E (type D, published): hidden, its type is a draft
--   instructors I1 (A and E), I2 (B), I3 (only C)
--
-- Students reading lesson content after approval is Phase 3; here every
-- student must see none of it.

begin;

create temp table verify_results (
  id serial primary key,
  test text not null,
  result text not null,
  detail text
);

create function pg_temp.check(p_test text, p_ok boolean, p_detail text default null)
returns void
language sql
as $$
  insert into verify_results (test, result, detail)
  values (p_test, case when p_ok then 'PASS' else 'FAIL' end, p_detail);
$$;

create function pg_temp.claims(p_uid text)
returns text
language sql
as $$
  select json_build_object(
    'sub', p_uid,
    'role', 'authenticated',
    'user_metadata', json_build_object('role', 'super_admin')
  )::text;
$$;

-- ============================================================================
-- Setup: accounts and content (as the database owner)
-- ============================================================================
do $$
declare
  v_run text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  v_name text;
  v_id uuid;
  v_ex uuid;
begin
  foreach v_name in array array['s1', 't1', 't2', 't3', 'a1', 'sa1'] loop
    v_id := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values (
      '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
      v_name || '-' || v_run || '@verify.invalid', now(), '{}'::jsonb,
      jsonb_build_object('full_name', 'Test ' || v_name, 'locale', 'en', 'role', 'super_admin'),
      now(), now());
    perform set_config('t.' || v_name, v_id::text, true);
  end loop;

  insert into public.user_roles (user_id, role) values
    (current_setting('t.t1')::uuid, 'teacher'),
    (current_setting('t.t2')::uuid, 'teacher'),
    (current_setting('t.a1')::uuid, 'admin'),
    (current_setting('t.sa1')::uuid, 'super_admin');

  insert into public.course_types (slug, title_am, title_en, published)
    values ('verify-p-' || v_run, 'ሙከራ', 'Verify P', true) returning id into v_id;
  perform set_config('t.type_p', v_id::text, true);
  insert into public.course_types (slug, title_am, title_en, published)
    values ('verify-d-' || v_run, 'ሙከራ', 'Verify D', false) returning id into v_id;
  perform set_config('t.type_d', v_id::text, true);

  insert into public.instructors (user_id, name_am, name_en)
    values (current_setting('t.t1')::uuid, 'መምህር', 'Teacher One') returning id into v_id;
  perform set_config('t.ins1', v_id::text, true);
  insert into public.instructors (user_id, name_am, name_en)
    values (current_setting('t.t2')::uuid, 'መምህር', 'Teacher Two') returning id into v_id;
  perform set_config('t.ins2', v_id::text, true);
  insert into public.instructors (name_am, name_en)
    values ('መምህር', 'Teacher Three') returning id into v_id;
  perform set_config('t.ins3', v_id::text, true);

  insert into public.courses (type_id, instructor_id, slug, title_am, title_en, published)
    values (current_setting('t.type_p')::uuid, current_setting('t.ins1')::uuid, 'verify-a-' || v_run, 'ሀ', 'A', true)
    returning id into v_id;
  perform set_config('t.course_a', v_id::text, true);
  insert into public.courses (type_id, instructor_id, slug, title_am, title_en, published)
    values (current_setting('t.type_p')::uuid, current_setting('t.ins2')::uuid, 'verify-b-' || v_run, 'ለ', 'B', true)
    returning id into v_id;
  perform set_config('t.course_b', v_id::text, true);
  insert into public.courses (type_id, instructor_id, slug, title_am, title_en, published)
    values (current_setting('t.type_p')::uuid, current_setting('t.ins3')::uuid, 'verify-c-' || v_run, 'ሐ', 'C', false)
    returning id into v_id;
  perform set_config('t.course_c', v_id::text, true);
  insert into public.courses (type_id, instructor_id, slug, title_am, title_en, published)
    values (current_setting('t.type_d')::uuid, current_setting('t.ins1')::uuid, 'verify-e-' || v_run, 'መ', 'E', true)
    returning id into v_id;
  perform set_config('t.course_e', v_id::text, true);

  foreach v_name in array array['a', 'b', 'c', 'e'] loop
    insert into public.phases (course_id, title_am, title_en)
      values (current_setting('t.course_' || v_name)::uuid, 'ክፍል', 'Phase ' || v_name)
      returning id into v_id;
    perform set_config('t.ph_' || v_name, v_id::text, true);
  end loop;

  -- course_id is deliberately wrong here: the trigger must take it from the phase.
  insert into public.lessons (phase_id, course_id, title_am, title_en, duration_seconds, published)
    values (current_setting('t.ph_a')::uuid, current_setting('t.course_b')::uuid, 'ትምህርት', 'A1', 600, true)
    returning id into v_id;
  perform set_config('t.les_a1', v_id::text, true);
  insert into public.lessons (phase_id, title_am, title_en, published)
    values (current_setting('t.ph_a')::uuid, 'ትምህርት', 'A2', false) returning id into v_id;
  perform set_config('t.les_a2', v_id::text, true);
  insert into public.lessons (phase_id, title_am, title_en, published)
    values (current_setting('t.ph_b')::uuid, 'ትምህርት', 'B1', true) returning id into v_id;
  perform set_config('t.les_b1', v_id::text, true);
  insert into public.lessons (phase_id, title_am, title_en, published)
    values (current_setting('t.ph_c')::uuid, 'ትምህርት', 'C1', true) returning id into v_id;
  perform set_config('t.les_c1', v_id::text, true);

  foreach v_name in array array['a1', 'a2', 'b1', 'c1'] loop
    insert into public.lesson_content (lesson_id, video_id, notes_am, notes_en)
      values (current_setting('t.les_' || v_name)::uuid, 'dQw4w9WgXcQ', 'ማስታወሻ', 'Notes');
    insert into public.assignments (lesson_id, prompt_am, prompt_en)
      values (current_setting('t.les_' || v_name)::uuid, 'ተግባር', 'Assignment');
    insert into public.lesson_files (lesson_id, name, storage_path)
      values (current_setting('t.les_' || v_name)::uuid, 'notes.pdf', current_setting('t.les_' || v_name) || '/notes.pdf');
    insert into public.exercises (lesson_id, question_am, question_en, options)
      values (current_setting('t.les_' || v_name)::uuid, 'ጥያቄ', 'Question',
        '[{"am": "አዎ", "en": "Yes"}, {"am": "አይ", "en": "No"}]'::jsonb)
      returning id into v_ex;
    insert into public.exercise_keys (exercise_id, correct_index) values (v_ex, 1);
    perform set_config('t.ex_' || v_name, v_ex::text, true);
  end loop;

  insert into public.course_teachers (course_id, user_id) values
    (current_setting('t.course_a')::uuid, current_setting('t.t1')::uuid),
    (current_setting('t.course_b')::uuid, current_setting('t.t2')::uuid),
    (current_setting('t.course_a')::uuid, current_setting('t.t3')::uuid);

  perform pg_temp.check('setup: test accounts and content created', true, 'run ' || v_run);
exception when others then
  perform pg_temp.check('setup: test accounts and content created', false, sqlerrm);
end $$;

-- Files in storage, uploaded by the admin (this also tests the upload rule).
do $$
declare
  v_a1 text := current_setting('t.les_a1');
  v_a2 text := current_setting('t.les_a2');
  v_b1 text := current_setting('t.les_b1');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  insert into storage.objects (bucket_id, name) values
    ('lesson-files', v_a1 || '/notes.pdf'),
    ('lesson-files', v_a2 || '/notes.pdf'),
    ('lesson-files', v_b1 || '/notes.pdf'),
    ('public-media', 'verify/' || v_a1 || '.webp');
  reset role;
  perform pg_temp.check('admin: uploads lesson files and public images', true, null);
exception when others then
  reset role;
  perform pg_temp.check('admin: uploads lesson files and public images', false, sqlerrm);
end $$;

-- ============================================================================
-- Database structure
-- ============================================================================
do $$
declare
  v_missing text;
begin
  select string_agg(t, ', ') into v_missing
  from unnest(array[
    'course_types', 'instructors', 'courses', 'phases', 'lessons', 'lesson_content',
    'lesson_files', 'exercises', 'exercise_keys', 'assignments', 'course_teachers'
  ]) t
  where not exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = t and c.relrowsecurity
  );
  perform pg_temp.check('structure: RLS is on for every new table', v_missing is null, coalesce('missing: ' || v_missing, 'all 11'));
end $$;

do $$
declare
  v_bad text;
begin
  select string_agg(table_name || '.' || column_name, ', ') into v_bad
  from information_schema.columns
  where table_schema = 'public'
    and table_name in ('course_types', 'instructors', 'courses', 'phases', 'lessons')
    and (column_name like '%video%' or column_name like '%notes%');
  perform pg_temp.check('structure: no video or notes columns in the public outline tables', v_bad is null, coalesce(v_bad, 'ok'));
end $$;

do $$
declare
  v_bad text;
begin
  select string_agg(p.proname, ', ') into v_bad
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prosecdef
    and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%');
  perform pg_temp.check('structure: every SECURITY DEFINER function has a fixed search_path', v_bad is null, coalesce('missing: ' || v_bad, 'ok'));
end $$;

do $$
declare
  v_bad text;
begin
  select string_agg(f, ', ') into v_bad
  from unnest(array[
    'public.teaches(uuid)', 'public.has_access(uuid)', 'public.can_read_lesson(uuid)',
    'public.is_lesson_staff(uuid)', 'public.try_uuid(text)', 'public.lessons_set_course()',
    'public.exercise_keys_check_index()', 'public.exercises_check_key()', 'public.audit_content_change()'
  ]) f
  where has_function_privilege('anon', f, 'EXECUTE');
  perform pg_temp.check('grants: anon cannot run any of the new functions', v_bad is null, coalesce('can run: ' || v_bad, 'ok'));
end $$;

do $$
declare
  v_bad text;
begin
  select string_agg(f, ', ') into v_bad
  from unnest(array[
    'public.lessons_set_course()', 'public.exercise_keys_check_index()',
    'public.exercises_check_key()', 'public.audit_content_change()'
  ]) f
  where has_function_privilege('authenticated', f, 'EXECUTE');
  perform pg_temp.check('grants: signed-in users cannot run internal functions', v_bad is null, coalesce('can run: ' || v_bad, 'ok'));
end $$;

-- Behaviour is tested below, but no student can read a lesson until Phase 3,
-- so also check that answers are limited to staff, not to lesson readers.
do $$
declare
  v_qual text;
begin
  select qual into v_qual from pg_policies
  where schemaname = 'public' and tablename = 'exercise_keys' and cmd = 'SELECT';
  perform pg_temp.check('structure: exercise answers are for course staff only',
    v_qual like '%is_lesson_staff%' and v_qual not like '%can_read_lesson%'
      and (select count(*) from pg_policies where schemaname = 'public' and tablename = 'exercise_keys' and cmd in ('SELECT', 'ALL')) = 1,
    v_qual);
end $$;

do $$
declare
  v_ok boolean;
begin
  select bool_and(case id when 'public-media' then public and file_size_limit = 5242880
                          when 'lesson-files' then not public and file_size_limit = 20971520 end)
         and count(*) = 2
  into v_ok
  from storage.buckets where id in ('public-media', 'lesson-files');
  perform pg_temp.check('storage: public-media is public (5 MB), lesson-files is private (20 MB)', coalesce(v_ok, false), null);
end $$;

do $$
declare
  v_course uuid;
begin
  select course_id into v_course from public.lessons where id = current_setting('t.les_a1')::uuid;
  perform pg_temp.check('lessons: course is always taken from the phase', v_course = current_setting('t.course_a')::uuid, null);
end $$;

-- ============================================================================
-- Anonymous visitors: published outline only, nothing gated
-- ============================================================================
do $$
declare
  v_tp uuid := current_setting('t.type_p'); v_td uuid := current_setting('t.type_d');
  v_ca uuid := current_setting('t.course_a'); v_cb uuid := current_setting('t.course_b');
  v_cc uuid := current_setting('t.course_c'); v_ce uuid := current_setting('t.course_e');
  v_i1 uuid := current_setting('t.ins1'); v_i2 uuid := current_setting('t.ins2'); v_i3 uuid := current_setting('t.ins3');
  v_pa uuid := current_setting('t.ph_a'); v_pb uuid := current_setting('t.ph_b');
  v_pc uuid := current_setting('t.ph_c'); v_pe uuid := current_setting('t.ph_e');
  v_la1 uuid := current_setting('t.les_a1'); v_la2 uuid := current_setting('t.les_a2');
  v_lb1 uuid := current_setting('t.les_b1'); v_lc1 uuid := current_setting('t.les_c1');
  v_types text; v_courses text; v_ins text; v_phases text; v_lessons text;
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  select string_agg(n, ',' order by n) into v_types
    from (values ('P', v_tp), ('D', v_td)) x(n, id) where exists (select 1 from public.course_types t where t.id = x.id);
  select string_agg(n, ',' order by n) into v_courses
    from (values ('A', v_ca), ('B', v_cb), ('C', v_cc), ('E', v_ce)) x(n, id) where exists (select 1 from public.courses c where c.id = x.id);
  select string_agg(n, ',' order by n) into v_ins
    from (values ('I1', v_i1), ('I2', v_i2), ('I3', v_i3)) x(n, id) where exists (select 1 from public.instructors i where i.id = x.id);
  select string_agg(n, ',' order by n) into v_phases
    from (values ('A', v_pa), ('B', v_pb), ('C', v_pc), ('E', v_pe)) x(n, id) where exists (select 1 from public.phases p where p.id = x.id);
  select string_agg(n, ',' order by n) into v_lessons
    from (values ('A1', v_la1), ('A2', v_la2), ('B1', v_lb1), ('C1', v_lc1)) x(n, id) where exists (select 1 from public.lessons l where l.id = x.id);
  reset role;
  perform pg_temp.check('anon: sees published course types only', v_types = 'P', v_types);
  perform pg_temp.check('anon: sees published courses of published types only', v_courses = 'A,B', v_courses);
  perform pg_temp.check('anon: sees instructors of published courses only', v_ins = 'I1,I2', v_ins);
  perform pg_temp.check('anon: sees phases of published courses only', v_phases = 'A,B', v_phases);
  perform pg_temp.check('anon: sees published lessons of published courses only', v_lessons = 'A1,B1', v_lessons);
exception when others then
  reset role;
  perform pg_temp.check('anon: reads the public outline', false, sqlerrm);
end $$;

do $$
declare
  v_table text;
  v_n int;
begin
  foreach v_table in array array['lesson_content', 'lesson_files', 'exercises', 'exercise_keys', 'assignments', 'course_teachers'] loop
    begin
      perform set_config('request.jwt.claims', '{"role":"anon"}', true);
      set local role anon;
      execute format('select count(*) from public.%I', v_table) into v_n;
      reset role;
      perform pg_temp.check('anon: cannot read ' || v_table, v_n = 0, v_n || ' rows visible');
    exception when others then
      reset role;
      perform pg_temp.check('anon: cannot read ' || v_table, sqlerrm like '%permission denied%', sqlerrm);
    end;
  end loop;
end $$;

do $$
declare
  v_n int;
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  select count(*) into v_n from storage.objects where bucket_id = 'lesson-files';
  reset role;
  perform pg_temp.check('anon: cannot list lesson files in storage', v_n = 0, v_n || ' visible');
exception when others then
  reset role;
  perform pg_temp.check('anon: cannot list lesson files in storage', sqlerrm like '%permission denied%', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  insert into public.course_types (slug, title_am, title_en) values ('verify-anon', 'ሙከራ', 'x');
  reset role;
  perform pg_temp.check('anon: cannot add a course type', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('anon: cannot add a course type', sqlerrm like '%permission denied%' or sqlerrm like '%row-level security%', sqlerrm);
end $$;

-- ============================================================================
-- Students: outline yes, gated content no (Phase 3 adds approved access)
-- ============================================================================
do $$
declare
  v_ca uuid := current_setting('t.course_a'); v_cb uuid := current_setting('t.course_b');
  v_cc uuid := current_setting('t.course_c'); v_ce uuid := current_setting('t.course_e');
  v_la1 uuid := current_setting('t.les_a1'); v_la2 uuid := current_setting('t.les_a2');
  v_lb1 uuid := current_setting('t.les_b1'); v_lc1 uuid := current_setting('t.les_c1');
  v_courses text; v_lessons text;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  select string_agg(n, ',' order by n) into v_courses
    from (values ('A', v_ca), ('B', v_cb), ('C', v_cc), ('E', v_ce)) x(n, id) where exists (select 1 from public.courses c where c.id = x.id);
  select string_agg(n, ',' order by n) into v_lessons
    from (values ('A1', v_la1), ('A2', v_la2), ('B1', v_lb1), ('C1', v_lc1)) x(n, id) where exists (select 1 from public.lessons l where l.id = x.id);
  reset role;
  perform pg_temp.check('student: sees the same outline as a visitor', v_courses = 'A,B' and v_lessons = 'A1,B1', v_courses || ' / ' || v_lessons);
exception when others then
  reset role;
  perform pg_temp.check('student: sees the same outline as a visitor', false, sqlerrm);
end $$;

do $$
declare
  v_table text;
  v_n int;
  v_uid text := current_setting('t.s1');
begin
  foreach v_table in array array['lesson_content', 'lesson_files', 'exercises', 'exercise_keys', 'assignments', 'course_teachers'] loop
    perform set_config('request.jwt.claims', pg_temp.claims(v_uid), true);
    set local role authenticated;
    execute format('select count(*) from public.%I', v_table) into v_n;
    reset role;
    perform pg_temp.check('student: reads no ' || v_table, v_n = 0, v_n || ' rows visible');
  end loop;
exception when others then
  reset role;
  perform pg_temp.check('student: reads no gated content', false, sqlerrm);
end $$;

do $$
declare
  v_n int;
  v_access boolean;
  v_ca uuid := current_setting('t.course_a');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  select count(*) into v_n from storage.objects where bucket_id = 'lesson-files';
  v_access := public.has_access(v_ca);
  reset role;
  perform pg_temp.check('student: cannot list lesson files in storage', v_n = 0, v_n || ' visible');
  perform pg_temp.check('student: has no course access yet (Phase 3)', not v_access, null);
exception when others then
  reset role;
  perform pg_temp.check('student: cannot list lesson files in storage', false, sqlerrm);
end $$;

do $$
declare
  v_n int;
  v_ca uuid := current_setting('t.course_a');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  update public.courses set title_en = 'hacked' where id = v_ca;
  get diagnostics v_n = row_count;
  reset role;
  perform pg_temp.check('student: cannot edit a course', v_n = 0, v_n || ' rows changed');
exception when others then
  reset role;
  perform pg_temp.check('student: cannot edit a course', true, sqlerrm);
end $$;

do $$
declare
  v_ph uuid := current_setting('t.ph_a');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  insert into public.lessons (phase_id, title_am, title_en) values (v_ph, 'ሙከራ', 'x');
  reset role;
  perform pg_temp.check('student: cannot add a lesson', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('student: cannot add a lesson', sqlerrm like '%row-level security%', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  insert into storage.objects (bucket_id, name) values ('public-media', 'verify/student.webp');
  reset role;
  perform pg_temp.check('student: cannot upload to public-media', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('student: cannot upload to public-media', sqlerrm like '%row-level security%', sqlerrm);
end $$;

do $$
declare
  v_ca uuid := current_setting('t.course_a');
  v_uid uuid := current_setting('t.s1');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(v_uid::text), true);
  set local role authenticated;
  insert into public.course_teachers (course_id, user_id) values (v_ca, v_uid);
  reset role;
  perform pg_temp.check('student: cannot make themselves a course teacher', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('student: cannot make themselves a course teacher', sqlerrm like '%row-level security%', sqlerrm);
end $$;

-- ============================================================================
-- Teachers: read everything in their own courses, change nothing
-- ============================================================================
do $$
declare
  v_la1 uuid := current_setting('t.les_a1'); v_la2 uuid := current_setting('t.les_a2');
  v_lb1 uuid := current_setting('t.les_b1'); v_lc1 uuid := current_setting('t.les_c1');
  v_ea1 uuid := current_setting('t.ex_a1'); v_ea2 uuid := current_setting('t.ex_a2'); v_eb1 uuid := current_setting('t.ex_b1');
  v_lessons text; v_content text; v_keys text; v_files text; v_assign text;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t1')), true);
  set local role authenticated;
  select string_agg(n, ',' order by n) into v_lessons
    from (values ('A1', v_la1), ('A2', v_la2), ('B1', v_lb1), ('C1', v_lc1)) x(n, id) where exists (select 1 from public.lessons l where l.id = x.id);
  select string_agg(n, ',' order by n) into v_content
    from (values ('A1', v_la1), ('A2', v_la2), ('B1', v_lb1), ('C1', v_lc1)) x(n, id)
    where exists (select 1 from public.lesson_content c where c.lesson_id = x.id and c.video_id is not null);
  select string_agg(n, ',' order by n) into v_assign
    from (values ('A1', v_la1), ('A2', v_la2), ('B1', v_lb1), ('C1', v_lc1)) x(n, id) where exists (select 1 from public.assignments a where a.lesson_id = x.id);
  select string_agg(n, ',' order by n) into v_keys
    from (values ('A1', v_ea1), ('A2', v_ea2), ('B1', v_eb1)) x(n, id) where exists (select 1 from public.exercise_keys k where k.exercise_id = x.id);
  select string_agg(n, ',' order by n) into v_files
    from (values ('A1', v_la1), ('A2', v_la2), ('B1', v_lb1)) x(n, id)
    where exists (select 1 from storage.objects o where o.bucket_id = 'lesson-files' and o.name = x.id::text || '/notes.pdf');
  reset role;
  perform pg_temp.check('teacher: sees own course lessons, drafts included, and no others', v_lessons = 'A1,A2,B1', v_lessons);
  perform pg_temp.check('teacher: reads video and notes of own course only', v_content = 'A1,A2', v_content);
  perform pg_temp.check('teacher: reads assignments of own course only', v_assign = 'A1,A2', v_assign);
  perform pg_temp.check('teacher: reads exercise answers of own course only', v_keys = 'A1,A2', v_keys);
  perform pg_temp.check('teacher: opens lesson files of own course only', v_files = 'A1,A2', v_files);
exception when others then
  reset role;
  perform pg_temp.check('teacher: reads own course content', false, sqlerrm);
end $$;

do $$
declare
  v_la1 uuid := current_setting('t.les_a1'); v_lb1 uuid := current_setting('t.les_b1');
  v_content text;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t2')), true);
  set local role authenticated;
  select string_agg(n, ',' order by n) into v_content
    from (values ('A1', v_la1), ('B1', v_lb1)) x(n, id) where exists (select 1 from public.lesson_content c where c.lesson_id = x.id);
  reset role;
  perform pg_temp.check('teacher 2: reads course B content, not course A', v_content = 'B1', v_content);
exception when others then
  reset role;
  perform pg_temp.check('teacher 2: reads course B content, not course A', false, sqlerrm);
end $$;

do $$
declare
  v_n int;
  v_access boolean;
  v_ca uuid := current_setting('t.course_a');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t3')), true);
  set local role authenticated;
  select count(*) into v_n from public.lesson_content;
  v_access := public.teaches(v_ca);
  reset role;
  perform pg_temp.check('assigned without teacher role: reads nothing', v_n = 0 and not v_access, v_n || ' rows visible');
exception when others then
  reset role;
  perform pg_temp.check('assigned without teacher role: reads nothing', false, sqlerrm);
end $$;

do $$
declare
  v_n int;
  v_total int := 0;
  v_la1 uuid := current_setting('t.les_a1');
  v_ca uuid := current_setting('t.course_a');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t1')), true);
  set local role authenticated;
  update public.lesson_content set notes_en = 'changed' where lesson_id = v_la1;
  get diagnostics v_n = row_count; v_total := v_total + v_n;
  update public.courses set published = false where id = v_ca;
  get diagnostics v_n = row_count; v_total := v_total + v_n;
  update public.exercise_keys set correct_index = 0;
  get diagnostics v_n = row_count; v_total := v_total + v_n;
  delete from public.lessons where id = v_la1;
  get diagnostics v_n = row_count; v_total := v_total + v_n;
  reset role;
  perform pg_temp.check('teacher: cannot change or delete own course content', v_total = 0, v_total || ' rows changed');
exception when others then
  reset role;
  perform pg_temp.check('teacher: cannot change or delete own course content', false, sqlerrm);
end $$;

do $$
declare
  v_la1 text := current_setting('t.les_a1');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t1')), true);
  set local role authenticated;
  insert into storage.objects (bucket_id, name) values ('lesson-files', v_la1 || '/teacher.pdf');
  reset role;
  perform pg_temp.check('teacher: cannot upload lesson files', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('teacher: cannot upload lesson files', sqlerrm like '%row-level security%', sqlerrm);
end $$;

do $$
declare
  v_ids text;
  v_t1 uuid := current_setting('t.t1');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(v_t1::text), true);
  set local role authenticated;
  select string_agg(distinct (user_id = v_t1)::text, ',') into v_ids from public.course_teachers;
  reset role;
  perform pg_temp.check('teacher: sees only their own course assignments', v_ids = 'true', v_ids);
exception when others then
  reset role;
  perform pg_temp.check('teacher: sees only their own course assignments', false, sqlerrm);
end $$;

-- ============================================================================
-- Admins: everything, drafts included; write content; cannot assign teachers
-- ============================================================================
do $$
declare
  v_cc uuid := current_setting('t.course_c'); v_ce uuid := current_setting('t.course_e');
  v_td uuid := current_setting('t.type_d'); v_i3 uuid := current_setting('t.ins3');
  v_eb1 uuid := current_setting('t.ex_b1');
  v_n int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  select (select count(*) from public.courses where id in (v_cc, v_ce))
       + (select count(*) from public.course_types where id = v_td)
       + (select count(*) from public.instructors where id = v_i3)
       + (select count(*) from public.exercise_keys where exercise_id = v_eb1)
  into v_n;
  reset role;
  perform pg_temp.check('admin: sees drafts, hidden instructors and all answers', v_n = 5, v_n || ' of 5');
exception when others then
  reset role;
  perform pg_temp.check('admin: sees drafts, hidden instructors and all answers', false, sqlerrm);
end $$;

do $$
declare
  v_type uuid; v_ins uuid; v_course uuid; v_phase uuid; v_lesson uuid; v_lesson_course uuid; v_ex uuid;
  v_run text := current_setting('t.run', true);
  v_slug text := 'verify-new-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  insert into public.course_types (slug, title_am, title_en) values (v_slug, 'አዲስ', 'New') returning id into v_type;
  insert into public.instructors (name_am, name_en) values ('አዲስ', 'New') returning id into v_ins;
  insert into public.courses (type_id, instructor_id, slug, title_am, title_en)
    values (v_type, v_ins, v_slug, 'አዲስ', 'New') returning id into v_course;
  insert into public.phases (course_id, title_am, title_en) values (v_course, 'ክፍል', 'Phase') returning id into v_phase;
  insert into public.lessons (phase_id, title_am, title_en) values (v_phase, 'ትምህርት', 'Lesson')
    returning id, course_id into v_lesson, v_lesson_course;
  insert into public.lesson_content (lesson_id, video_id) values (v_lesson, 'abcdefghij_');
  insert into public.exercises (lesson_id, question_am, question_en, options)
    values (v_lesson, 'ጥያቄ', 'Q', '[{"am": "ሀ", "en": "a"}, {"am": "ለ", "en": "b"}, {"am": "ሐ", "en": "c"}]')
    returning id into v_ex;
  insert into public.exercise_keys (exercise_id, correct_index) values (v_ex, 2);
  reset role;
  perform set_config('t.new_course', v_course::text, true);
  perform set_config('t.new_lesson', v_lesson::text, true);
  perform set_config('t.new_ex', v_ex::text, true);
  perform pg_temp.check('admin: builds a course (insert ... returning works)',
    v_type is not null and v_course is not null and v_lesson_course = v_course, null);
exception when others then
  reset role;
  perform pg_temp.check('admin: builds a course (insert ... returning works)', false, sqlerrm);
end $$;

do $$
declare
  v_course uuid := current_setting('t.new_course');
  v_a1 uuid := current_setting('t.a1');
  v_n int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(v_a1::text), true);
  set local role authenticated;
  update public.courses set published = true where id = v_course;
  update public.courses set summary_en = 'Edited' where id = v_course;
  reset role;
  select count(*) into v_n from public.audit_log
  where target_type = 'courses' and target_id = v_course::text and actor_id = v_a1
    and action in ('courses.insert', 'courses.published', 'courses.update');
  perform pg_temp.check('audit: create, publish and edit are logged with the admin as actor', v_n = 3, v_n || ' of 3');
exception when others then
  reset role;
  perform pg_temp.check('audit: create, publish and edit are logged with the admin as actor', false, sqlerrm);
end $$;

do $$
declare
  v_lesson uuid := current_setting('t.new_lesson');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  update public.lesson_content set video_id = 'https://youtu.be/x' where lesson_id = v_lesson;
  reset role;
  perform pg_temp.check('rules: a video must be an 11-character YouTube ID', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('rules: a video must be an 11-character YouTube ID', sqlerrm like '%lesson_content_video_id_format%', sqlerrm);
end $$;

do $$
declare
  v_lesson uuid := current_setting('t.new_lesson');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  insert into public.exercises (lesson_id, question_am, question_en, options)
    values (v_lesson, 'ጥያቄ', 'Q', '[{"am": "ሀ", "en": "a"}, {"am": "ለ"}]');
  reset role;
  perform pg_temp.check('rules: every option needs Amharic and English text', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('rules: every option needs Amharic and English text', sqlerrm like '%exercises_options_shape%', sqlerrm);
end $$;

do $$
declare
  v_lesson uuid := current_setting('t.new_lesson');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  insert into public.exercises (lesson_id, question_am, question_en, options)
    values (v_lesson, 'ጥያቄ', 'Q', '[{"am": "ሀ", "en": "a"}]');
  reset role;
  perform pg_temp.check('rules: an exercise needs at least 2 options', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('rules: an exercise needs at least 2 options', sqlerrm like '%exercises_options_shape%', sqlerrm);
end $$;

do $$
declare
  v_ex uuid := current_setting('t.new_ex');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  update public.exercise_keys set correct_index = 3 where exercise_id = v_ex;
  reset role;
  perform pg_temp.check('rules: the answer must be one of the options', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('rules: the answer must be one of the options', sqlerrm = 'answer_out_of_range', sqlerrm);
end $$;

do $$
declare
  v_ex uuid := current_setting('t.new_ex');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  update public.exercises set options = '[{"am": "ሀ", "en": "a"}, {"am": "ለ", "en": "b"}]' where id = v_ex;
  reset role;
  perform pg_temp.check('rules: removing options cannot strand the answer', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('rules: removing options cannot strand the answer', sqlerrm = 'answer_out_of_range', sqlerrm);
end $$;

do $$
declare
  v_lesson uuid := current_setting('t.new_lesson');
  v_other text := current_setting('t.les_a1');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  insert into public.lesson_files (lesson_id, name, storage_path) values (v_lesson, 'x.pdf', v_other || '/x.pdf');
  reset role;
  perform pg_temp.check('rules: a lesson file must sit in its own lesson''s folder', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('rules: a lesson file must sit in its own lesson''s folder', sqlerrm like '%lesson_files_path_in_lesson%', sqlerrm);
end $$;

do $$
declare
  v_course uuid := current_setting('t.course_c');
  v_t2 uuid := current_setting('t.t2');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  insert into public.course_teachers (course_id, user_id) values (v_course, v_t2);
  reset role;
  perform pg_temp.check('admin: cannot assign teachers to courses', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('admin: cannot assign teachers to courses', sqlerrm like '%row-level security%', sqlerrm);
end $$;

-- ============================================================================
-- Super admin: assigns teachers (teacher accounts only)
-- ============================================================================
do $$
declare
  v_course uuid := current_setting('t.course_c');
  v_t2 uuid := current_setting('t.t2');
  v_sa1 uuid := current_setting('t.sa1');
  v_teaches boolean;
  v_n int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(v_sa1::text), true);
  set local role authenticated;
  insert into public.course_teachers (course_id, user_id, assigned_by) values (v_course, v_t2, v_sa1);
  reset role;

  perform set_config('request.jwt.claims', pg_temp.claims(v_t2::text), true);
  set local role authenticated;
  v_teaches := public.teaches(v_course);
  reset role;

  select count(*) into v_n from public.audit_log
  where action = 'course_teachers.insert' and actor_id = v_sa1 and details ->> 'user_id' = v_t2::text;
  perform pg_temp.check('super admin: assigns a teacher, who then teaches the course; logged', v_teaches and v_n = 1, null);
exception when others then
  reset role;
  perform pg_temp.check('super admin: assigns a teacher, who then teaches the course; logged', false, sqlerrm);
end $$;

do $$
declare
  v_course uuid := current_setting('t.course_c');
  v_s1 uuid := current_setting('t.s1');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.sa1')), true);
  set local role authenticated;
  insert into public.course_teachers (course_id, user_id) values (v_course, v_s1);
  reset role;
  perform pg_temp.check('super admin: cannot assign a student as a course teacher', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('super admin: cannot assign a student as a course teacher', sqlerrm like '%row-level security%', sqlerrm);
end $$;

do $$
declare
  v_lesson uuid := current_setting('t.new_lesson');
  v_n int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.sa1')), true);
  set local role authenticated;
  delete from public.lessons where id = v_lesson;
  get diagnostics v_n = row_count;
  reset role;
  select count(*) into v_n from public.lesson_content where lesson_id = v_lesson;
  perform pg_temp.check('super admin: deletes a lesson, and its content goes with it', v_n = 0, null);
exception when others then
  reset role;
  perform pg_temp.check('super admin: deletes a lesson, and its content goes with it', false, sqlerrm);
end $$;

-- ============================================================================
-- Result
-- ============================================================================
reset role;

select id, test, result, detail
from verify_results
order by id;

rollback;
