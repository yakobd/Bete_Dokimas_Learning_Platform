-- verify_0007_account_deletion.sql
-- Run AFTER supabase/migrations/0007_account_deletion.sql, in the Supabase SQL editor.
--
-- Everything happens inside one transaction that is rolled back at the end,
-- so nothing is saved (no real account is deleted). Do not change the final
-- `rollback;` to `commit;`. The result is one table. Every row should say PASS.
--
-- People (all fake, all rolled back):
--   s1, s2  a linked couple, both approved for a course, both with progress
--   s3      a student on their own, with an unused invite code
--   t1      teacher of the course (replied to s1's question)
--   a1      admin;  sa1 super admin
-- Every token carries user_metadata {"role": "super_admin"}, which must be ignored.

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
  v_course uuid;
  v_ph uuid;
  v_lesson uuid;
  v_couple uuid;
  v_q uuid;
begin
  foreach v_name in array array['s1', 's2', 's3', 't1', 'a1', 'sa1'] loop
    v_id := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
      v_name || '-' || v_run || '@verify.invalid', now(), '{}'::jsonb,
      jsonb_build_object('full_name', 'Test ' || v_name, 'locale', 'en', 'role', 'super_admin'), now(), now());
    perform set_config('t.' || v_name, v_id::text, true);
  end loop;

  insert into public.user_roles (user_id, role) values
    (current_setting('t.t1')::uuid, 'teacher'),
    (current_setting('t.a1')::uuid, 'admin'),
    (current_setting('t.sa1')::uuid, 'super_admin');

  insert into public.couples (id) values (gen_random_uuid()) returning id into v_couple;
  perform set_config('t.couple', v_couple::text, true);
  update public.profiles set couple_id = v_couple
    where id in (current_setting('t.s1')::uuid, current_setting('t.s2')::uuid);

  insert into public.couples (id, invite_code) values (gen_random_uuid(), 'ABCD-' || upper(substr(translate(v_run, '01iol', '23456'), 1, 4)))
    returning id into v_couple;
  perform set_config('t.couple3', v_couple::text, true);
  update public.profiles set couple_id = v_couple where id = current_setting('t.s3')::uuid;

  insert into public.course_types (slug, title_am, title_en, published)
    values ('verify7-' || v_run, 'ሙከራ', 'Verify', true) returning id into v_type;
  insert into public.instructors (name_am, name_en) values ('መምህር', 'Teacher') returning id into v_ins;
  insert into public.courses (type_id, instructor_id, slug, title_am, title_en, published)
    values (v_type, v_ins, 'verify7-' || v_run, 'ሀ', 'A', true) returning id into v_course;
  perform set_config('t.course', v_course::text, true);
  insert into public.phases (course_id, title_am, title_en) values (v_course, 'ክፍል', 'Phase') returning id into v_ph;
  insert into public.lessons (phase_id, title_am, title_en, published) values (v_ph, 'ት', 'L', true) returning id into v_lesson;
  perform set_config('t.lesson', v_lesson::text, true);
  insert into public.course_teachers (course_id, user_id) values (v_course, current_setting('t.t1')::uuid);

  insert into public.course_access (user_id, course_id, status) values
    (current_setting('t.s1')::uuid, v_course, 'approved'),
    (current_setting('t.s2')::uuid, v_course, 'approved'),
    (current_setting('t.s3')::uuid, v_course, 'pending');
  insert into public.lesson_progress (user_id, lesson_id, course_id, watched_seconds) values
    (current_setting('t.s1')::uuid, v_lesson, v_course, 10),
    (current_setting('t.s2')::uuid, v_lesson, v_course, 20);
  insert into public.exercise_attempts (user_id, lesson_id, course_id, answers, score, total) values
    (current_setting('t.s1')::uuid, v_lesson, v_course, '{}'::jsonb, 1, 1);
  insert into public.assignment_submissions (user_id, lesson_id, course_id, body) values
    (current_setting('t.s1')::uuid, v_lesson, v_course, 'Answer');
  insert into public.lesson_questions (user_id, lesson_id, course_id, body) values
    (current_setting('t.s1')::uuid, v_lesson, v_course, 'Question') returning id into v_q;
  insert into public.question_replies (question_id, user_id, author_name, body) values
    (v_q, current_setting('t.t1')::uuid, 'Test t1', 'Reply');
  insert into public.student_notes (user_id, lesson_id, body) values
    (current_setting('t.s1')::uuid, v_lesson, 'My note');

  perform pg_temp.check('setup: couple, course, progress and student work created', true, 'run ' || v_run);
exception when others then
  perform pg_temp.check('setup: couple, course, progress and student work created', false, sqlerrm);
end $$;

-- ============================================================================
-- Who may call it
-- ============================================================================
do $$
begin
  perform pg_temp.check('grants: visitors cannot run delete_own_account()',
    not has_function_privilege('anon', 'public.delete_own_account()', 'EXECUTE'), null);
  perform pg_temp.check('grants: signed-in people can',
    has_function_privilege('authenticated', 'public.delete_own_account()', 'EXECUTE'), null);
  perform pg_temp.check('structure: it takes no user id (only oneself)',
    not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'delete_own_account' and p.pronargs > 0), null);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  perform public.delete_own_account();
  reset role;
  perform pg_temp.check('visitor: cannot delete anything', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('visitor: cannot delete anything', sqlerrm like '%permission denied%' or sqlerrm = 'not_authenticated', sqlerrm);
end $$;

do $$
declare
  v_name text;
begin
  foreach v_name in array array['t1', 'a1', 'sa1'] loop
    begin
      perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.' || v_name)), true);
      set local role authenticated;
      perform public.delete_own_account();
      reset role;
      perform pg_temp.check('staff: ' || v_name || ' cannot delete their account', false, 'allowed');
    exception when others then
      reset role;
      perform pg_temp.check('staff: ' || v_name || ' cannot delete their account',
        sqlerrm = 'staff_account' and exists (select 1 from auth.users where id = current_setting('t.' || v_name)::uuid), sqlerrm);
    end;
  end loop;
end $$;

do $$
begin
  -- A teacher with no role left but still assigned to a course is staff too.
  delete from public.user_roles where user_id = current_setting('t.t1')::uuid;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t1')), true);
  set local role authenticated;
  perform public.delete_own_account();
  reset role;
  perform pg_temp.check('staff: still assigned to a course also counts as staff', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('staff: still assigned to a course also counts as staff', sqlerrm = 'staff_account', sqlerrm);
end $$;

-- ============================================================================
-- A student deletes their account
-- ============================================================================
do $$
declare
  v_s1 uuid := current_setting('t.s1')::uuid;
  v_left text;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(v_s1::text), true);
  set local role authenticated;
  perform public.delete_own_account();
  reset role;

  select string_agg(t, ', ') into v_left from (
    select 'auth.users' t where exists (select 1 from auth.users where id = v_s1)
    union all select 'profiles' where exists (select 1 from public.profiles where id = v_s1)
    union all select 'course_access' where exists (select 1 from public.course_access where user_id = v_s1)
    union all select 'lesson_progress' where exists (select 1 from public.lesson_progress where user_id = v_s1)
    union all select 'exercise_attempts' where exists (select 1 from public.exercise_attempts where user_id = v_s1)
    union all select 'assignment_submissions' where exists (select 1 from public.assignment_submissions where user_id = v_s1)
    union all select 'lesson_questions' where exists (select 1 from public.lesson_questions where user_id = v_s1)
    union all select 'question_replies' where exists (select 1 from public.question_replies r
      join public.lesson_questions q on q.id = r.question_id where q.user_id = v_s1)
    union all select 'question_replies (orphans)' where exists (select 1 from public.question_replies where body = 'Reply')
    union all select 'student_notes' where exists (select 1 from public.student_notes where user_id = v_s1)
  ) x;
  perform pg_temp.check('student: the account and everything it owns is gone', v_left is null, coalesce('left: ' || v_left, 'all gone'));
exception when others then
  reset role;
  perform pg_temp.check('student: the account and everything it owns is gone', false, sqlerrm);
end $$;

do $$
declare
  v_s2 uuid := current_setting('t.s2')::uuid;
  v_couple uuid;
  v_progress int;
  v_access text;
  v_code text;
begin
  select couple_id into v_couple from public.profiles where id = v_s2;
  select count(*) into v_progress from public.lesson_progress where user_id = v_s2;
  select status into v_access from public.course_access where user_id = v_s2;
  perform pg_temp.check('partner: keeps the account, access and progress',
    v_couple = current_setting('t.couple')::uuid and v_progress = 1 and v_access = 'approved',
    coalesce(v_access, 'no access') || ', ' || v_progress || ' progress rows');

  perform set_config('request.jwt.claims', pg_temp.claims(v_s2::text), true);
  set local role authenticated;
  v_code := public.create_invite_code();
  reset role;
  perform pg_temp.check('partner: can invite a partner again', v_code is not null, null);
exception when others then
  reset role;
  perform pg_temp.check('partner: can invite a partner again', false, sqlerrm);
end $$;

do $$
declare
  v_row public.audit_log%rowtype;
begin
  select * into v_row from public.audit_log
    where action = 'account.deleted' and target_id = current_setting('t.s1') order by id desc limit 1;
  perform pg_temp.check('audit: one entry, no personal details, no actor left',
    found and v_row.actor_id is null and v_row.details = '{}'::jsonb, coalesce(v_row.details::text, 'missing'));
end $$;

do $$
declare
  v_s3 uuid := current_setting('t.s3')::uuid;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(v_s3::text), true);
  set local role authenticated;
  perform public.delete_own_account();
  reset role;
  perform pg_temp.check('single student: the empty couple (unused invite code) is removed too',
    not exists (select 1 from public.couples where id = current_setting('t.couple3')::uuid)
      and not exists (select 1 from auth.users where id = v_s3), null);
exception when others then
  reset role;
  perform pg_temp.check('single student: the empty couple (unused invite code) is removed too', false, sqlerrm);
end $$;

do $$
declare
  v_ok boolean;
begin
  select exists (select 1 from auth.users where id = current_setting('t.t1')::uuid)
     and exists (select 1 from auth.users where id = current_setting('t.a1')::uuid)
     and exists (select 1 from auth.users where id = current_setting('t.sa1')::uuid)
     and exists (select 1 from public.courses where id = current_setting('t.course')::uuid)
    into v_ok;
  perform pg_temp.check('others: staff accounts and the course are untouched', v_ok, null);
end $$;

-- ============================================================================
-- Result
-- ============================================================================
reset role;

select id, test, result, detail
from verify_results
order by id;

rollback;
