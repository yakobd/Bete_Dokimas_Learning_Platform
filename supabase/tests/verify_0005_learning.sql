-- verify_0005_learning.sql
-- Run AFTER supabase/migrations/0005_learning.sql, in the Supabase SQL editor.
--
-- Everything happens inside one transaction that is rolled back at the end,
-- so nothing is saved. Do not change the final `rollback;` to `commit;`.
-- The result is one table. Every row should say PASS.
--
-- People (all fake, all rolled back):
--   s1, s2  a linked couple, both approved for course A; s1 also for course B
--   s3      a student without access ("stranger")
--   s4      another approved student of course A, not related to s1
--   t1      teacher of course A;  t2 teacher of course B
--   a1      admin
-- Every token carries user_metadata {"role": "super_admin"}, which must be ignored.
--
-- Content:
--   course A (sequential): L1 (video 100 s, 2 exercises, assignment), L2 (video 100 s), L3 (draft)
--   course B (not sequential): B1, B2
--
-- Inside one transaction now() does not move, so the script sets
-- last_seen_at back by hand to stand for the seconds that passed.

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
  select json_build_object('sub', p_uid, 'role', 'authenticated',
    'user_metadata', json_build_object('role', 'super_admin'))::text;
$$;

-- Watched seconds of a user for a lesson (read as the owner).
create function pg_temp.watched(p_user text, p_lesson text)
returns numeric
language sql
as $$
  select coalesce((select watched_seconds from public.lesson_progress
    where user_id = p_user::uuid and lesson_id = p_lesson::uuid), -1);
$$;

-- Pretend p_seconds have passed since the last report.
create function pg_temp.wait(p_user text, p_lesson text, p_seconds int)
returns void
language sql
as $$
  update public.lesson_progress
    set last_seen_at = now() - make_interval(secs => p_seconds)
    where user_id = p_user::uuid and lesson_id = p_lesson::uuid;
$$;

-- ============================================================================
-- Setup (as the database owner)
-- ============================================================================
do $$
declare
  v_run text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  v_name text;
  v_id uuid;
  v_type uuid;
  v_ins uuid;
  v_couple uuid;
  v_ph uuid;
begin
  foreach v_name in array array['s1', 's2', 's3', 's4', 't1', 't2', 'a1'] loop
    v_id := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
      v_name || '-' || v_run || '@verify.invalid', now(), '{}'::jsonb,
      jsonb_build_object('full_name', 'Test ' || v_name, 'locale', 'en', 'role', 'super_admin'), now(), now());
    perform set_config('t.' || v_name, v_id::text, true);
  end loop;

  insert into public.user_roles (user_id, role) values
    (current_setting('t.t1')::uuid, 'teacher'),
    (current_setting('t.t2')::uuid, 'teacher'),
    (current_setting('t.a1')::uuid, 'admin');

  insert into public.couples (id) values (gen_random_uuid()) returning id into v_couple;
  update public.profiles set couple_id = v_couple
    where id in (current_setting('t.s1')::uuid, current_setting('t.s2')::uuid);

  insert into public.course_types (slug, title_am, title_en, published)
    values ('verify5-' || v_run, 'ሙከራ', 'Verify', true) returning id into v_type;
  insert into public.instructors (name_am, name_en) values ('መምህር', 'Teacher') returning id into v_ins;

  -- Course A, sequential.
  insert into public.courses (type_id, instructor_id, slug, title_am, title_en, published, sequential)
    values (v_type, v_ins, 'verify5-a-' || v_run, 'ሀ', 'A', true, true) returning id into v_id;
  perform set_config('t.course_a', v_id::text, true);
  insert into public.phases (course_id, title_am, title_en, position) values (v_id, 'ክፍል', 'Phase 1', 0) returning id into v_ph;
  insert into public.lessons (phase_id, title_am, title_en, duration_seconds, position, published)
    values (v_ph, 'ት', 'L1', 100, 0, true) returning id into v_id;
  perform set_config('t.l1', v_id::text, true);
  insert into public.phases (course_id, title_am, title_en, position)
    values (current_setting('t.course_a')::uuid, 'ክፍል', 'Phase 2', 1) returning id into v_ph;
  insert into public.lessons (phase_id, title_am, title_en, duration_seconds, position, published)
    values (v_ph, 'ት', 'L2', 100, 0, true) returning id into v_id;
  perform set_config('t.l2', v_id::text, true);
  insert into public.lessons (phase_id, title_am, title_en, duration_seconds, position, published)
    values (v_ph, 'ት', 'L3', 100, 1, false) returning id into v_id;
  perform set_config('t.l3', v_id::text, true);

  -- Course B, any order.
  insert into public.courses (type_id, instructor_id, slug, title_am, title_en, published, sequential)
    values (v_type, v_ins, 'verify5-b-' || v_run, 'ለ', 'B', true, false) returning id into v_id;
  perform set_config('t.course_b', v_id::text, true);
  insert into public.phases (course_id, title_am, title_en) values (v_id, 'ክፍል', 'Phase') returning id into v_ph;
  insert into public.lessons (phase_id, title_am, title_en, duration_seconds, position, published)
    values (v_ph, 'ት', 'B1', 100, 0, true) returning id into v_id;
  perform set_config('t.b1', v_id::text, true);
  insert into public.lessons (phase_id, title_am, title_en, duration_seconds, position, published)
    values (v_ph, 'ት', 'B2', 100, 1, true) returning id into v_id;
  perform set_config('t.b2', v_id::text, true);

  insert into public.lesson_content (lesson_id, video_id)
  select id, 'dQw4w9WgXcQ' from public.lessons
  where id = any (array[current_setting('t.l1'), current_setting('t.l2'), current_setting('t.l3'),
                        current_setting('t.b1'), current_setting('t.b2')]::uuid[]);

  insert into public.exercises (lesson_id, question_am, question_en, options, position)
    values (current_setting('t.l1')::uuid, 'ጥ1', 'Q1', '[{"am":"ሀ","en":"a"},{"am":"ለ","en":"b"}]', 0) returning id into v_id;
  perform set_config('t.ex1', v_id::text, true);
  insert into public.exercise_keys (exercise_id, correct_index) values (v_id, 1);
  insert into public.exercises (lesson_id, question_am, question_en, options, position)
    values (current_setting('t.l1')::uuid, 'ጥ2', 'Q2', '[{"am":"ሀ","en":"a"},{"am":"ለ","en":"b"},{"am":"ሐ","en":"c"}]', 1) returning id into v_id;
  perform set_config('t.ex2', v_id::text, true);
  insert into public.exercise_keys (exercise_id, correct_index) values (v_id, 2);
  insert into public.assignments (lesson_id, prompt_am, prompt_en)
    values (current_setting('t.l1')::uuid, 'ጻፉ', 'Write');

  insert into public.course_teachers (course_id, user_id) values
    (current_setting('t.course_a')::uuid, current_setting('t.t1')::uuid),
    (current_setting('t.course_b')::uuid, current_setting('t.t2')::uuid);

  insert into public.course_access (user_id, course_id, status) values
    (current_setting('t.s1')::uuid, current_setting('t.course_a')::uuid, 'approved'),
    (current_setting('t.s2')::uuid, current_setting('t.course_a')::uuid, 'approved'),
    (current_setting('t.s4')::uuid, current_setting('t.course_a')::uuid, 'approved'),
    (current_setting('t.s1')::uuid, current_setting('t.course_b')::uuid, 'approved');

  perform pg_temp.check('setup: accounts, couple, courses and access created', true, 'run ' || v_run);
exception when others then
  perform pg_temp.check('setup: accounts, couple, courses and access created', false, sqlerrm);
end $$;

-- A lesson file for L2, uploaded by the admin.
do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  insert into storage.objects (bucket_id, name) values ('lesson-files', current_setting('t.l2') || '/l2.pdf');
  reset role;
exception when others then
  reset role;
  perform pg_temp.check('setup: lesson file uploaded', false, sqlerrm);
end $$;

-- ============================================================================
-- Structure and grants
-- ============================================================================
do $$
declare
  v_bad text;
begin
  select string_agg(t, ', ') into v_bad
  from unnest(array['lesson_progress', 'exercise_attempts', 'assignment_submissions',
                    'lesson_questions', 'question_replies', 'student_notes']) t
  where not (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
             where n.nspname = 'public' and c.relname = t);
  perform pg_temp.check('structure: RLS is on for every new table', v_bad is null, coalesce('off: ' || v_bad, 'ok'));

  select string_agg(t, ', ') into v_bad
  from unnest(array['lesson_progress', 'exercise_attempts', 'assignment_submissions',
                    'lesson_questions', 'question_replies']) t
  where has_table_privilege('authenticated', 'public.' || t, 'INSERT')
     or has_table_privilege('authenticated', 'public.' || t, 'UPDATE')
     or has_table_privilege('authenticated', 'public.' || t, 'DELETE');
  perform pg_temp.check('grants: students cannot write progress, answers, submissions or questions directly',
    v_bad is null, coalesce('writable: ' || v_bad, 'ok'));

  select string_agg(t, ', ') into v_bad
  from unnest(array['lesson_progress', 'exercise_attempts', 'assignment_submissions',
                    'lesson_questions', 'question_replies', 'student_notes']) t
  where has_table_privilege('anon', 'public.' || t, 'SELECT');
  perform pg_temp.check('grants: visitors cannot read any of them', v_bad is null, coalesce('readable: ' || v_bad, 'ok'));

  select string_agg(f, ', ') into v_bad
  from unnest(array['public.record_progress(uuid, numeric, numeric)', 'public.submit_exercise(uuid, jsonb)',
    'public.exercise_result(uuid)', 'public.submit_assignment(uuid, text, text, text)',
    'public.ask_question(uuid, text)', 'public.complete_lesson(uuid)', 'public.lesson_unlocked(uuid)']) f
  where has_function_privilege('anon', f, 'EXECUTE');
  perform pg_temp.check('grants: visitors cannot run the learning functions', v_bad is null, coalesce('can run: ' || v_bad, 'ok'));

  select string_agg(p.proname, ', ') into v_bad
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prosecdef
    and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%');
  perform pg_temp.check('structure: every SECURITY DEFINER function has a fixed search_path', v_bad is null, coalesce('missing: ' || v_bad, 'ok'));

  perform pg_temp.check('storage: the submissions bucket is private',
    (select not public from storage.buckets where id = 'submissions'), null);
end $$;

-- ============================================================================
-- Locked lessons
-- ============================================================================
do $$
declare
  v_l1 int; v_l2 int; v_l2_ex int; v_l2_files int; v_b2 int;
  v_l1id uuid := current_setting('t.l1'); v_l2id uuid := current_setting('t.l2');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  select count(*) into v_l1 from public.lesson_content where lesson_id = v_l1id;
  select count(*) into v_l2 from public.lesson_content where lesson_id = v_l2id;
  select count(*) into v_l2_ex from public.lesson_files where lesson_id = v_l2id;
  select count(*) into v_l2_files from storage.objects where bucket_id = 'lesson-files' and name like v_l2id::text || '/%';
  select count(*) into v_b2 from public.lesson_content where lesson_id = current_setting('t.b2')::uuid;
  reset role;
  perform pg_temp.check('locked: the first lesson is open', v_l1 = 1, v_l1 || ' rows');
  perform pg_temp.check('locked: the next lesson''s video and notes stay closed', v_l2 = 0, v_l2 || ' rows');
  perform pg_temp.check('locked: its files stay closed too', v_l2_ex = 0 and v_l2_files = 0, v_l2_ex || ' / ' || v_l2_files);
  perform pg_temp.check('not sequential: any lesson is open', v_b2 = 1, v_b2 || ' rows');
exception when others then
  reset role;
  perform pg_temp.check('locked lessons', false, sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  perform public.record_progress(current_setting('t.l2')::uuid, 10, 100);
  reset role;
  perform pg_temp.check('locked: no progress can be recorded on a locked lesson', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('locked: no progress can be recorded on a locked lesson', sqlerrm = 'lesson_not_available', sqlerrm);
end $$;

do $$
declare
  v_n int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t1')), true);
  set local role authenticated;
  select count(*) into v_n from public.lesson_content where lesson_id = current_setting('t.l2')::uuid;
  reset role;
  perform pg_temp.check('teacher: never locked', v_n = 1, v_n || ' rows');
exception when others then
  reset role;
  perform pg_temp.check('teacher: never locked', false, sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s3')), true);
  set local role authenticated;
  perform public.record_progress(current_setting('t.l1')::uuid, 10, 100);
  reset role;
  perform pg_temp.check('stranger: cannot record progress', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('stranger: cannot record progress', sqlerrm = 'lesson_not_available', sqlerrm);
end $$;

-- ============================================================================
-- Watched time
-- ============================================================================
do $$
declare
  v_s1 text := current_setting('t.s1'); v_l1 text := current_setting('t.l1');
  v_first numeric; v_ten numeric; v_skip numeric; v_back numeric; v_paused numeric; v_gap numeric; v_pos numeric;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(v_s1), true);
  set local role authenticated;
  perform public.record_progress(v_l1::uuid, 0, 999);
  reset role;
  v_first := pg_temp.watched(v_s1, v_l1);

  -- 10 seconds of normal playing.
  perform pg_temp.wait(v_s1, v_l1, 10);
  perform set_config('request.jwt.claims', pg_temp.claims(v_s1), true);
  set local role authenticated;
  perform public.record_progress(v_l1::uuid, 10, 999);
  reset role;
  v_ten := pg_temp.watched(v_s1, v_l1);

  -- Jump to 90 s after another 10 seconds: only 10 more count.
  perform pg_temp.wait(v_s1, v_l1, 10);
  perform set_config('request.jwt.claims', pg_temp.claims(v_s1), true);
  set local role authenticated;
  perform public.record_progress(v_l1::uuid, 90, 999);
  reset role;
  v_skip := pg_temp.watched(v_s1, v_l1);

  -- Back to 20 s: nothing counts.
  perform pg_temp.wait(v_s1, v_l1, 10);
  perform set_config('request.jwt.claims', pg_temp.claims(v_s1), true);
  set local role authenticated;
  perform public.record_progress(v_l1::uuid, 20, 999);
  reset role;
  v_back := pg_temp.watched(v_s1, v_l1);

  -- Paused for a minute (same position): nothing counts.
  perform pg_temp.wait(v_s1, v_l1, 60);
  perform set_config('request.jwt.claims', pg_temp.claims(v_s1), true);
  set local role authenticated;
  perform public.record_progress(v_l1::uuid, 20, 999);
  reset role;
  v_paused := pg_temp.watched(v_s1, v_l1);

  -- Ten minutes away, then a report far ahead: at most 30 s count.
  perform pg_temp.wait(v_s1, v_l1, 600);
  perform set_config('request.jwt.claims', pg_temp.claims(v_s1), true);
  set local role authenticated;
  perform public.record_progress(v_l1::uuid, 99, 999);
  reset role;
  v_gap := pg_temp.watched(v_s1, v_l1);

  -- Many reports in the same instant add nothing.
  perform set_config('request.jwt.claims', pg_temp.claims(v_s1), true);
  set local role authenticated;
  perform public.record_progress(v_l1::uuid, 100, 999);
  perform public.record_progress(v_l1::uuid, 100, 999);
  reset role;

  perform set_config('request.jwt.claims', pg_temp.claims(v_s1), true);
  set local role authenticated;
  v_pos := (public.record_progress(v_l1::uuid, 5000, 999) ->> 'position')::numeric;
  reset role;

  perform pg_temp.check('progress: the first report only starts the clock', v_first = 0, v_first::text);
  perform pg_temp.check('progress: 10 seconds of playing count as 10', v_ten between 9.9 and 10.5, v_ten::text);
  perform pg_temp.check('progress: skipping ahead does not count', v_skip <= 21, v_skip::text);
  perform pg_temp.check('progress: going back does not count', v_back = v_skip, v_back::text);
  perform pg_temp.check('progress: a paused player does not count', v_paused = v_back, v_paused::text);
  perform pg_temp.check('progress: a long gap counts at most 30 seconds', v_gap - v_paused <= 30, (v_gap - v_paused)::text);
  perform pg_temp.check('progress: reports in quick succession add nothing', pg_temp.watched(v_s1, v_l1) = v_gap, null);
  perform pg_temp.check('progress: capped at the studio''s video length, not the player''s', v_pos = 100, v_pos::text);
exception when others then
  reset role;
  perform pg_temp.check('progress: watched time', false, sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  update public.lesson_progress set watched_seconds = 100, completed_at = now();
  reset role;
  perform pg_temp.check('progress: students cannot change it directly', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('progress: students cannot change it directly', sqlerrm like '%permission denied%', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  perform public.complete_lesson(current_setting('t.l1')::uuid);
  reset role;
  perform pg_temp.check('complete: refused before 90% is watched', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('complete: refused before 90% is watched', sqlerrm = 'video_not_watched', sqlerrm);
end $$;

-- From here on, s1 has watched L1 (the owner sets 95 seconds).
update public.lesson_progress set watched_seconds = 95
  where user_id = current_setting('t.s1')::uuid and lesson_id = current_setting('t.l1')::uuid;

-- ============================================================================
-- Exercises
-- ============================================================================
do $$
declare
  v_keys int; v_before jsonb;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  select count(*) into v_keys from public.exercise_keys;
  v_before := public.exercise_result(current_setting('t.l1')::uuid);
  reset role;
  perform pg_temp.check('exercises: answer keys are never readable', v_keys = 0, v_keys || ' rows');
  perform pg_temp.check('exercises: no answers before the first attempt', v_before is null, coalesce(v_before::text, 'null'));
exception when others then
  reset role;
  perform pg_temp.check('exercises: answer keys are never readable', false, sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  perform public.complete_lesson(current_setting('t.l1')::uuid);
  reset role;
  perform pg_temp.check('complete: refused before the exercises are answered', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('complete: refused before the exercises are answered', sqlerrm = 'exercises_not_done', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  perform public.submit_exercise(current_setting('t.l1')::uuid, jsonb_build_object(current_setting('t.ex1'), 1));
  reset role;
  perform pg_temp.check('exercises: every question must be answered', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('exercises: every question must be answered', sqlerrm = 'answers_incomplete', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  perform public.submit_exercise(current_setting('t.l1')::uuid,
    jsonb_build_object(current_setting('t.ex1'), 1, current_setting('t.ex2'), 3));
  reset role;
  perform pg_temp.check('exercises: an option that does not exist is refused', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('exercises: an option that does not exist is refused', sqlerrm = 'answer_out_of_range', sqlerrm);
end $$;

do $$
declare
  v_result jsonb;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  v_result := public.submit_exercise(current_setting('t.l1')::uuid,
    jsonb_build_object(current_setting('t.ex1'), 1, current_setting('t.ex2'), 0));
  reset role;
  perform pg_temp.check('exercises: graded on the server (1 of 2)',
    (v_result ->> 'score')::int = 1 and (v_result ->> 'total')::int = 2, v_result ->> 'score');
  perform pg_temp.check('exercises: after checking, the correct options are shown',
    (v_result -> 'correct' ->> current_setting('t.ex2'))::int = 2, v_result ->> 'correct');
exception when others then
  reset role;
  perform pg_temp.check('exercises: graded on the server (1 of 2)', false, sqlerrm);
end $$;

do $$
declare
  v_partner int; v_t1 int; v_t2 int; v_res jsonb;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s2')), true);
  set local role authenticated;
  select count(*) into v_partner from public.exercise_attempts;
  v_res := public.exercise_result(current_setting('t.l1')::uuid);
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t1')), true);
  set local role authenticated;
  select count(*) into v_t1 from public.exercise_attempts;
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t2')), true);
  set local role authenticated;
  select count(*) into v_t2 from public.exercise_attempts;
  reset role;
  perform pg_temp.check('exercises: the partner does not see the answers (nor the keys)', v_partner = 0 and v_res is null, v_partner::text);
  perform pg_temp.check('exercises: the course teacher sees them, another teacher does not', v_t1 = 1 and v_t2 = 0, v_t1 || ' / ' || v_t2);
exception when others then
  reset role;
  perform pg_temp.check('exercises: who sees the answers', false, sqlerrm);
end $$;

-- ============================================================================
-- Assignment
-- ============================================================================
do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  perform public.complete_lesson(current_setting('t.l1')::uuid);
  reset role;
  perform pg_temp.check('complete: refused before the assignment is submitted', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('complete: refused before the assignment is submitted', sqlerrm = 'assignment_not_submitted', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  perform public.submit_assignment(current_setting('t.l1')::uuid, '   ', null, null);
  reset role;
  perform pg_temp.check('assignment: an empty submission is refused', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('assignment: an empty submission is refused', sqlerrm = 'empty_submission', sqlerrm);
end $$;

-- Uploads: own folder yes; partner's folder and a locked lesson's folder no.
do $$
declare
  v_own text := current_setting('t.course_a') || '/' || current_setting('t.s1') || '/' || current_setting('t.l1') || '/answer.pdf';
begin
  perform set_config('t.file', v_own, true);
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  insert into storage.objects (bucket_id, name) values ('submissions', v_own);
  reset role;
  perform pg_temp.check('assignment: a student uploads into their own folder', true, null);
exception when others then
  reset role;
  perform pg_temp.check('assignment: a student uploads into their own folder', false, sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  insert into storage.objects (bucket_id, name)
    values ('submissions', current_setting('t.course_a') || '/' || current_setting('t.s2') || '/' || current_setting('t.l1') || '/x.pdf');
  reset role;
  perform pg_temp.check('assignment: no uploads into someone else''s folder', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('assignment: no uploads into someone else''s folder', sqlerrm like '%row-level security%', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  insert into storage.objects (bucket_id, name)
    values ('submissions', current_setting('t.course_a') || '/' || current_setting('t.s1') || '/' || current_setting('t.l2') || '/x.pdf');
  reset role;
  perform pg_temp.check('assignment: no uploads for a locked lesson', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('assignment: no uploads for a locked lesson', sqlerrm like '%row-level security%', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  perform public.submit_assignment(current_setting('t.l1')::uuid, 'My answer',
    current_setting('t.course_a') || '/' || current_setting('t.s1') || '/' || current_setting('t.l1') || '/missing.pdf', 'missing.pdf');
  reset role;
  perform pg_temp.check('assignment: a file that was not uploaded is refused', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('assignment: a file that was not uploaded is refused', sqlerrm = 'bad_file', sqlerrm);
end $$;

do $$
declare
  v_id uuid; v_status text;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  v_id := public.submit_assignment(current_setting('t.l1')::uuid, 'My answer', current_setting('t.file'), 'answer.pdf');
  reset role;
  perform set_config('t.sub', v_id::text, true);
  select status into v_status from public.assignment_submissions where id = v_id;
  perform pg_temp.check('assignment: submitted with a file', v_status = 'submitted', v_status);
exception when others then
  reset role;
  perform pg_temp.check('assignment: submitted with a file', false, sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  perform public.submit_assignment(current_setting('t.l1')::uuid, 'Changed my mind', null, null);
  reset role;
  perform pg_temp.check('assignment: no second submission while waiting for review', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('assignment: no second submission while waiting for review', sqlerrm = 'already_submitted', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  update public.assignment_submissions set status = 'accepted';
  reset role;
  perform pg_temp.check('assignment: students cannot set their own status', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('assignment: students cannot set their own status', sqlerrm like '%permission denied%', sqlerrm);
end $$;

-- A teacher asks for a revision (Phase 5 adds the button; the owner stands in).
update public.assignment_submissions set status = 'needs_revision', feedback = 'More please'
  where id = nullif(current_setting('t.sub', true), '')::uuid;

do $$
declare
  v_status text;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  perform public.submit_assignment(current_setting('t.l1')::uuid, 'My longer answer', null, null);
  reset role;
  select status into v_status from public.assignment_submissions where id = nullif(current_setting('t.sub', true), '')::uuid;
  perform pg_temp.check('assignment: resubmitted after a revision request', v_status = 'submitted', v_status);
exception when others then
  reset role;
  perform pg_temp.check('assignment: resubmitted after a revision request', false, sqlerrm);
end $$;

do $$
declare
  v_partner int; v_partner_files int; v_t1 int; v_t1_files int; v_t2 int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s2')), true);
  set local role authenticated;
  select count(*) into v_partner from public.assignment_submissions;
  select count(*) into v_partner_files from storage.objects where bucket_id = 'submissions';
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t1')), true);
  set local role authenticated;
  select count(*) into v_t1 from public.assignment_submissions;
  select count(*) into v_t1_files from storage.objects where bucket_id = 'submissions';
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t2')), true);
  set local role authenticated;
  select count(*) into v_t2 from public.assignment_submissions;
  reset role;
  perform pg_temp.check('assignment: the partner sees neither the submission nor the file', v_partner = 0 and v_partner_files = 0, v_partner || ' / ' || v_partner_files);
  perform pg_temp.check('assignment: the course teacher sees both', v_t1 = 1 and v_t1_files = 1, v_t1 || ' / ' || v_t1_files);
  perform pg_temp.check('assignment: another teacher sees nothing', v_t2 = 0, v_t2::text);
exception when others then
  reset role;
  perform pg_temp.check('assignment: who sees it', false, sqlerrm);
end $$;

-- ============================================================================
-- Completing and unlocking
-- ============================================================================
do $$
declare
  v_result jsonb; v_s1 int; v_s2 int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  v_result := public.complete_lesson(current_setting('t.l1')::uuid);
  select count(*) into v_s1 from public.lesson_content where lesson_id = current_setting('t.l2')::uuid;
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s2')), true);
  set local role authenticated;
  select count(*) into v_s2 from public.lesson_content where lesson_id = current_setting('t.l2')::uuid;
  reset role;
  perform pg_temp.check('complete: done once all requirements are met, with the next lesson',
    v_result ->> 'next_lesson' = current_setting('t.l2') and (v_result ->> 'course_complete')::boolean = false, v_result::text);
  perform pg_temp.check('complete: the next lesson opens', v_s1 = 1, v_s1 || ' rows');
  perform pg_temp.check('complete: it stays locked for the partner (each person separately)', v_s2 = 0, v_s2 || ' rows');
exception when others then
  reset role;
  perform pg_temp.check('complete: done once all requirements are met, with the next lesson', false, sqlerrm);
end $$;

do $$
declare
  v_result jsonb;
begin
  -- L2 has a video only; the owner stands in for 95 watched seconds.
  insert into public.lesson_progress (user_id, lesson_id, course_id, watched_seconds, video_duration)
    values (current_setting('t.s1')::uuid, current_setting('t.l2')::uuid, current_setting('t.course_a')::uuid, 95, 100);
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  v_result := public.complete_lesson(current_setting('t.l2')::uuid);
  reset role;
  perform pg_temp.check('complete: the last published lesson finishes the course (drafts do not count)',
    (v_result ->> 'course_complete')::boolean and v_result ->> 'next_lesson' is null, v_result::text);
exception when others then
  reset role;
  perform pg_temp.check('complete: the last published lesson finishes the course (drafts do not count)', false, sqlerrm);
end $$;

-- ============================================================================
-- Questions
-- ============================================================================
do $$
declare
  v_id uuid;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  v_id := public.ask_question(current_setting('t.l1')::uuid, 'What does this mean?');
  reset role;
  perform pg_temp.check('questions: an approved student asks', v_id is not null, null);
exception when others then
  reset role;
  perform pg_temp.check('questions: an approved student asks', false, sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s3')), true);
  set local role authenticated;
  perform public.ask_question(current_setting('t.l1')::uuid, 'Let me in');
  reset role;
  perform pg_temp.check('questions: a stranger cannot ask', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('questions: a stranger cannot ask', sqlerrm = 'lesson_not_available', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  insert into public.question_replies (question_id, body)
    select id, 'Answering myself' from public.lesson_questions limit 1;
  reset role;
  perform pg_temp.check('questions: students cannot write replies', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('questions: students cannot write replies', sqlerrm like '%permission denied%', sqlerrm);
end $$;

do $$
declare
  v_s2 int; v_s4 int; v_s3 int; v_t1 int; v_t2 int; v_a1 int;
  v_s2t text := current_setting('t.s2'); v_s4t text := current_setting('t.s4'); v_s3t text := current_setting('t.s3');
  v_t1t text := current_setting('t.t1'); v_t2t text := current_setting('t.t2'); v_a1t text := current_setting('t.a1');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(v_s2t), true);
  set local role authenticated;
  select count(*) into v_s2 from public.lesson_questions;
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(v_s4t), true);
  set local role authenticated;
  select count(*) into v_s4 from public.lesson_questions;
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(v_s3t), true);
  set local role authenticated;
  select count(*) into v_s3 from public.lesson_questions;
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(v_t1t), true);
  set local role authenticated;
  select count(*) into v_t1 from public.lesson_questions;
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(v_t2t), true);
  set local role authenticated;
  select count(*) into v_t2 from public.lesson_questions;
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(v_a1t), true);
  set local role authenticated;
  select count(*) into v_a1 from public.lesson_questions;
  reset role;
  perform pg_temp.check('questions: the partner sees them', v_s2 = 1, v_s2 || ' rows');
  perform pg_temp.check('questions: another student of the course does not', v_s4 = 0, v_s4 || ' rows');
  perform pg_temp.check('questions: a stranger does not', v_s3 = 0, v_s3 || ' rows');
  perform pg_temp.check('questions: the course teacher and admin see them, another teacher does not',
    v_t1 = 1 and v_a1 = 1 and v_t2 = 0, v_t1 || ' / ' || v_a1 || ' / ' || v_t2);
exception when others then
  reset role;
  perform pg_temp.check('questions: who sees them', false, sqlerrm);
end $$;

-- ============================================================================
-- My notes (private)
-- ============================================================================
do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  insert into public.student_notes (user_id, lesson_id, body)
    values (current_setting('t.s1')::uuid, current_setting('t.l1')::uuid, 'Private thought');
  update public.student_notes set body = 'Private thought, edited' where lesson_id = current_setting('t.l1')::uuid;
  reset role;
  perform pg_temp.check('notes: a student saves and edits their own note', true, null);
exception when others then
  reset role;
  perform pg_temp.check('notes: a student saves and edits their own note', false, sqlerrm);
end $$;

do $$
declare
  v_s2 int; v_t1 int; v_a1 int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s2')), true);
  set local role authenticated;
  select count(*) into v_s2 from public.student_notes;
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t1')), true);
  set local role authenticated;
  select count(*) into v_t1 from public.student_notes;
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  select count(*) into v_a1 from public.student_notes;
  reset role;
  perform pg_temp.check('notes: nobody else reads them (partner, teacher, admin)',
    v_s2 = 0 and v_t1 = 0 and v_a1 = 0, v_s2 || ' / ' || v_t1 || ' / ' || v_a1);
exception when others then
  reset role;
  perform pg_temp.check('notes: nobody else reads them (partner, teacher, admin)', false, sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  insert into public.student_notes (user_id, lesson_id, body)
    values (current_setting('t.s2')::uuid, current_setting('t.b1')::uuid, 'Pretending to be my partner');
  reset role;
  perform pg_temp.check('notes: nobody writes notes in another person''s name', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('notes: nobody writes notes in another person''s name', sqlerrm like '%row-level security%', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s2')), true);
  set local role authenticated;
  insert into public.student_notes (user_id, lesson_id, body)
    values (current_setting('t.s2')::uuid, current_setting('t.l2')::uuid, 'Early');
  reset role;
  perform pg_temp.check('notes: not on a locked lesson', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('notes: not on a locked lesson', sqlerrm like '%row-level security%', sqlerrm);
end $$;

-- ============================================================================
-- Progress visibility
-- ============================================================================
do $$
declare
  v_s2 int; v_s4 int; v_t1 int; v_t2 int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s2')), true);
  set local role authenticated;
  select count(*) into v_s2 from public.lesson_progress where user_id = current_setting('t.s1')::uuid;
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s4')), true);
  set local role authenticated;
  select count(*) into v_s4 from public.lesson_progress;
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t1')), true);
  set local role authenticated;
  select count(*) into v_t1 from public.lesson_progress where course_id = current_setting('t.course_a')::uuid;
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t2')), true);
  set local role authenticated;
  select count(*) into v_t2 from public.lesson_progress where course_id = current_setting('t.course_a')::uuid;
  reset role;
  perform pg_temp.check('progress: the partner sees it (side by side)', v_s2 = 2, v_s2 || ' rows');
  perform pg_temp.check('progress: another student does not', v_s4 = 0, v_s4 || ' rows');
  perform pg_temp.check('progress: the course teacher sees it, another teacher does not', v_t1 = 2 and v_t2 = 0, v_t1 || ' / ' || v_t2);
exception when others then
  reset role;
  perform pg_temp.check('progress: who sees it', false, sqlerrm);
end $$;

-- ============================================================================
-- Revoked access closes everything at once
-- ============================================================================
update public.course_access set status = 'revoked'
  where user_id = current_setting('t.s1')::uuid and course_id = current_setting('t.course_a')::uuid;

do $$
declare
  v_content int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  select count(*) into v_content from public.lesson_content
    where lesson_id in (current_setting('t.l1')::uuid, current_setting('t.l2')::uuid);
  perform public.record_progress(current_setting('t.l1')::uuid, 10, 100);
  reset role;
  perform pg_temp.check('revoked: completed lessons close too, and no progress is recorded', false, v_content || ' rows, progress allowed');
exception when others then
  reset role;
  perform pg_temp.check('revoked: completed lessons close too, and no progress is recorded', sqlerrm = 'lesson_not_available', sqlerrm);
end $$;

-- ============================================================================
-- Result
-- ============================================================================
reset role;

select id, test, result, detail
from verify_results
order by id;

rollback;
