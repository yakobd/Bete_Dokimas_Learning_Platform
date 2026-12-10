-- verify_0006_teaching.sql
-- Run AFTER supabase/migrations/0006_teaching.sql, in the Supabase SQL editor.
--
-- Everything happens inside one transaction that is rolled back at the end,
-- so nothing is saved. Do not change the final `rollback;` to `commit;`.
-- The result is one table. Every row should say PASS.
--
-- People (all fake, all rolled back):
--   s1, s2  a linked couple, approved for course A
--   s3      approved for course B
--   t1      teacher of course A;  t2 teacher of course B
--   t3      teacher of course A, who gets deactivated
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
  v_couple uuid;
  v_ph uuid;
  v_course text;
begin
  foreach v_name in array array['s1', 's2', 's3', 't1', 't2', 't3', 'a1', 'sa1'] loop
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
    (current_setting('t.t3')::uuid, 'teacher'),
    (current_setting('t.a1')::uuid, 'admin'),
    (current_setting('t.sa1')::uuid, 'super_admin');

  insert into public.couples (id) values (gen_random_uuid()) returning id into v_couple;
  update public.profiles set couple_id = v_couple
    where id in (current_setting('t.s1')::uuid, current_setting('t.s2')::uuid);

  insert into public.course_types (slug, title_am, title_en, published)
    values ('verify6-' || v_run, 'ሙከራ', 'Verify', true) returning id into v_type;
  insert into public.instructors (name_am, name_en) values ('መምህር', 'Teacher') returning id into v_ins;

  foreach v_course in array array['a', 'b'] loop
    insert into public.courses (type_id, instructor_id, slug, title_am, title_en, published)
      values (v_type, v_ins, 'verify6-' || v_course || '-' || v_run, 'ሀ', upper(v_course), true) returning id into v_id;
    perform set_config('t.course_' || v_course, v_id::text, true);
    insert into public.phases (course_id, title_am, title_en) values (v_id, 'ክፍል', 'Phase') returning id into v_ph;
    insert into public.lessons (phase_id, title_am, title_en, published) values (v_ph, 'ት', 'L' || v_course, true) returning id into v_id;
    perform set_config('t.les_' || v_course, v_id::text, true);
    insert into public.lesson_content (lesson_id, notes_en) values (v_id, 'Notes');
    insert into public.assignments (lesson_id, prompt_am, prompt_en) values (v_id, 'ጻፉ', 'Write');
  end loop;

  insert into public.course_teachers (course_id, user_id) values
    (current_setting('t.course_a')::uuid, current_setting('t.t1')::uuid),
    (current_setting('t.course_b')::uuid, current_setting('t.t2')::uuid),
    (current_setting('t.course_a')::uuid, current_setting('t.t3')::uuid);

  insert into public.course_access (user_id, course_id, status) values
    (current_setting('t.s1')::uuid, current_setting('t.course_a')::uuid, 'approved'),
    (current_setting('t.s2')::uuid, current_setting('t.course_a')::uuid, 'approved'),
    (current_setting('t.s3')::uuid, current_setting('t.course_b')::uuid, 'approved');

  insert into public.assignment_submissions (user_id, lesson_id, course_id, body) values
    (current_setting('t.s1')::uuid, current_setting('t.les_a')::uuid, current_setting('t.course_a')::uuid, 'Answer A')
    returning id into v_id;
  perform set_config('t.sub_a', v_id::text, true);
  insert into public.assignment_submissions (user_id, lesson_id, course_id, body) values
    (current_setting('t.s3')::uuid, current_setting('t.les_b')::uuid, current_setting('t.course_b')::uuid, 'Answer B')
    returning id into v_id;
  perform set_config('t.sub_b', v_id::text, true);

  insert into public.lesson_questions (user_id, lesson_id, course_id, body) values
    (current_setting('t.s1')::uuid, current_setting('t.les_a')::uuid, current_setting('t.course_a')::uuid, 'Question A')
    returning id into v_id;
  perform set_config('t.q_a', v_id::text, true);
  insert into public.lesson_questions (user_id, lesson_id, course_id, body) values
    (current_setting('t.s3')::uuid, current_setting('t.les_b')::uuid, current_setting('t.course_b')::uuid, 'Question B')
    returning id into v_id;
  perform set_config('t.q_b', v_id::text, true);

  insert into public.lesson_progress (user_id, lesson_id, course_id, watched_seconds) values
    (current_setting('t.s1')::uuid, current_setting('t.les_a')::uuid, current_setting('t.course_a')::uuid, 10),
    (current_setting('t.s3')::uuid, current_setting('t.les_b')::uuid, current_setting('t.course_b')::uuid, 10);

  perform pg_temp.check('setup: accounts, courses, submissions and questions created', true, 'run ' || v_run);
exception when others then
  perform pg_temp.check('setup: accounts, courses, submissions and questions created', false, sqlerrm);
end $$;

-- ============================================================================
-- Grants
-- ============================================================================
do $$
declare
  v_bad text;
begin
  select string_agg(f, ', ') into v_bad
  from unnest(array['public.review_submission(uuid, text, text)', 'public.reply_question(uuid, text)',
    'public.course_people(uuid)', 'public.deactivate_staff(uuid)', 'public.admin_overview()',
    'public.display_name(uuid)']) f
  where has_function_privilege('anon', f, 'EXECUTE');
  perform pg_temp.check('grants: visitors cannot run the new functions', v_bad is null, coalesce('can run: ' || v_bad, 'ok'));
  perform pg_temp.check('grants: display_name() is internal',
    not has_function_privilege('authenticated', 'public.display_name(uuid)', 'EXECUTE'), null);
  perform pg_temp.check('structure: course_people() returns no email or phone',
    not exists (
      select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'course_people'
        and exists (select 1 from unnest(p.proargnames) a where a in ('email', 'phone'))
    ), null);

  select string_agg(p.proname, ', ') into v_bad
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prosecdef
    and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%');
  perform pg_temp.check('structure: every SECURITY DEFINER function has a fixed search_path', v_bad is null, coalesce('missing: ' || v_bad, 'ok'));
end $$;

-- ============================================================================
-- Teacher A sees only course A
-- ============================================================================
do $$
declare
  v_subs text; v_qs text; v_progress int; v_people int; v_profile int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t1')), true);
  set local role authenticated;
  select string_agg(body, ',' order by body) into v_subs from public.assignment_submissions;
  select string_agg(body, ',' order by body) into v_qs from public.lesson_questions;
  select count(*) into v_progress from public.lesson_progress where course_id = current_setting('t.course_b')::uuid;
  select count(*) into v_people from public.course_people(current_setting('t.course_a')::uuid);
  select count(*) into v_profile from public.profiles where id = current_setting('t.s1')::uuid;
  reset role;
  perform pg_temp.check('teacher A: sees course A submissions only', v_subs = 'Answer A', v_subs);
  perform pg_temp.check('teacher A: sees course A questions only', v_qs = 'Question A', v_qs);
  perform pg_temp.check('teacher A: sees no progress in course B', v_progress = 0, v_progress::text);
  perform pg_temp.check('teacher A: gets the names of course A students', v_people = 2, v_people || ' people');
  perform pg_temp.check('teacher A: cannot read student profiles (email, phone)', v_profile = 0, v_profile || ' rows');
exception when others then
  reset role;
  perform pg_temp.check('teacher A: scope', false, sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t1')), true);
  set local role authenticated;
  perform * from public.course_people(current_setting('t.course_b')::uuid);
  reset role;
  perform pg_temp.check('teacher A: cannot list course B students', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('teacher A: cannot list course B students', sqlerrm = 'forbidden', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  perform * from public.course_people(current_setting('t.course_a')::uuid);
  reset role;
  perform pg_temp.check('student: cannot list classmates', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('student: cannot list classmates', sqlerrm = 'forbidden', sqlerrm);
end $$;

-- ============================================================================
-- Reviewing assignments
-- ============================================================================
do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t2')), true);
  set local role authenticated;
  perform public.review_submission(current_setting('t.sub_a')::uuid, 'accepted', 'Good');
  reset role;
  perform pg_temp.check('review: teacher B cannot review course A', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('review: teacher B cannot review course A', sqlerrm = 'forbidden', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  perform public.review_submission(current_setting('t.sub_a')::uuid, 'accepted', 'Great work, me');
  reset role;
  perform pg_temp.check('review: students cannot review their own work', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('review: students cannot review their own work', sqlerrm = 'forbidden', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t1')), true);
  set local role authenticated;
  perform public.review_submission(current_setting('t.sub_a')::uuid, 'needs_revision', '  ');
  reset role;
  perform pg_temp.check('review: a revision request needs feedback', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('review: a revision request needs feedback', sqlerrm = 'feedback_required', sqlerrm);
end $$;

do $$
declare
  v_row public.assignment_submissions%rowtype;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t1')), true);
  set local role authenticated;
  perform public.review_submission(current_setting('t.sub_a')::uuid, 'needs_revision', 'Please add an example');
  reset role;
  select * into v_row from public.assignment_submissions where id = current_setting('t.sub_a')::uuid;
  perform pg_temp.check('review: the course teacher asks for a revision',
    v_row.status = 'needs_revision' and v_row.feedback = 'Please add an example'
      and v_row.reviewed_by = current_setting('t.t1')::uuid and v_row.reviewer_name = 'Test t1',
    v_row.status || ' / ' || coalesce(v_row.reviewer_name, 'no name'));
  perform pg_temp.check('audit: the review is logged with the teacher as actor',
    exists (select 1 from public.audit_log where action = 'submission.reviewed'
      and actor_id = current_setting('t.t1')::uuid and target_id = current_setting('t.sub_a')), null);
exception when others then
  reset role;
  perform pg_temp.check('review: the course teacher asks for a revision', false, sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t1')), true);
  set local role authenticated;
  perform public.review_submission(current_setting('t.sub_a')::uuid, 'accepted', null);
  reset role;
  perform pg_temp.check('review: a reviewed submission waits for the student first', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('review: a reviewed submission waits for the student first', sqlerrm = 'already_reviewed', sqlerrm);
end $$;

do $$
declare
  v_status text; v_feedback text; v_name text;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  select status, feedback, reviewer_name into v_status, v_feedback, v_name
    from public.assignment_submissions where id = current_setting('t.sub_a')::uuid;
  perform public.submit_assignment(current_setting('t.les_a')::uuid, 'Answer A, with an example', null, null);
  reset role;
  perform pg_temp.check('student: sees the feedback and who gave it',
    v_status = 'needs_revision' and v_feedback = 'Please add an example' and v_name = 'Test t1', v_status);
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  perform public.review_submission(current_setting('t.sub_a')::uuid, 'accepted', 'Well done');
  reset role;
  select status, reviewer_name into v_status, v_name from public.assignment_submissions where id = current_setting('t.sub_a')::uuid;
  perform pg_temp.check('review: an admin accepts the resubmission', v_status = 'accepted' and v_name = 'Test a1', v_status || ' / ' || v_name);
exception when others then
  reset role;
  perform pg_temp.check('review: an admin accepts the resubmission', false, sqlerrm);
end $$;

-- ============================================================================
-- Replying to questions
-- ============================================================================
do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t2')), true);
  set local role authenticated;
  perform public.reply_question(current_setting('t.q_a')::uuid, 'Hello from B');
  reset role;
  perform pg_temp.check('reply: teacher B cannot reply in course A', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('reply: teacher B cannot reply in course A', sqlerrm = 'forbidden', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s2')), true);
  set local role authenticated;
  perform public.reply_question(current_setting('t.q_a')::uuid, 'I am the partner');
  reset role;
  perform pg_temp.check('reply: students (even the partner) cannot reply', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('reply: students (even the partner) cannot reply', sqlerrm = 'forbidden', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t1')), true);
  set local role authenticated;
  perform public.reply_question(current_setting('t.q_a')::uuid, '   ');
  reset role;
  perform pg_temp.check('reply: an empty reply is refused', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('reply: an empty reply is refused', sqlerrm = 'empty_reply', sqlerrm);
end $$;

do $$
declare
  v_s1 text; v_s2 int; v_s3 int; v_admin jsonb;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t1')), true);
  set local role authenticated;
  perform public.reply_question(current_setting('t.q_a')::uuid, 'Here is the answer');
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  v_admin := public.reply_question(current_setting('t.q_b')::uuid, 'Admin answer');
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  select string_agg(author_name || ': ' || body, ' | ') into v_s1 from public.question_replies;
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s2')), true);
  set local role authenticated;
  select count(*) into v_s2 from public.question_replies;
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s3')), true);
  set local role authenticated;
  select count(*) into v_s3 from public.question_replies where question_id = current_setting('t.q_a')::uuid;
  reset role;
  perform pg_temp.check('reply: the course teacher replies; the student sees it with the name', v_s1 = 'Test t1: Here is the answer', v_s1);
  perform pg_temp.check('reply: the partner sees it too', v_s2 = 1, v_s2::text);
  perform pg_temp.check('reply: a student of another course does not', v_s3 = 0, v_s3::text);
  perform pg_temp.check('reply: an admin replies in any course', v_admin ->> 'user_id' = current_setting('t.s3'), v_admin::text);
exception when others then
  reset role;
  perform pg_temp.check('reply: the course teacher replies; the student sees it with the name', false, sqlerrm);
end $$;

-- ============================================================================
-- Admin overview
-- ============================================================================
do $$
declare
  v jsonb;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  v := public.admin_overview();
  reset role;
  perform pg_temp.check('overview: admins get the counts',
    (v ->> 'students')::int >= 3 and (v ->> 'courses')::int >= 2 and v ? 'review' and v ? 'open_questions' and v ? 'pending', v::text);
exception when others then
  reset role;
  perform pg_temp.check('overview: admins get the counts', false, sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t1')), true);
  set local role authenticated;
  perform public.admin_overview();
  reset role;
  perform pg_temp.check('overview: teachers do not', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('overview: teachers do not', sqlerrm = 'forbidden', sqlerrm);
end $$;

-- ============================================================================
-- Roles
-- ============================================================================
do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  perform public.set_role(current_setting('t.s1')::uuid, 'teacher', true);
  reset role;
  perform pg_temp.check('roles: admins cannot change roles', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('roles: admins cannot change roles', sqlerrm = 'forbidden', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  insert into public.user_roles (user_id, role) values (current_setting('t.a1')::uuid, 'super_admin');
  reset role;
  perform pg_temp.check('roles: nobody writes the roles table directly', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('roles: nobody writes the roles table directly', sqlerrm like '%permission denied%', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.sa1')), true);
  set local role authenticated;
  perform public.set_role(current_setting('t.sa1')::uuid, 'super_admin', false);
  reset role;
  perform pg_temp.check('roles: the super admin cannot change their own role', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('roles: the super admin cannot change their own role', sqlerrm = 'cannot_change_own_role', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.sa1')), true);
  set local role authenticated;
  perform public.deactivate_staff(current_setting('t.sa1')::uuid);
  reset role;
  perform pg_temp.check('deactivate: not oneself', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('deactivate: not oneself', sqlerrm = 'cannot_change_own_role', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  perform public.deactivate_staff(current_setting('t.t3')::uuid);
  reset role;
  perform pg_temp.check('deactivate: admins cannot', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('deactivate: admins cannot', sqlerrm = 'forbidden', sqlerrm);
end $$;

-- ============================================================================
-- Deactivated staff lose access at once
-- ============================================================================
do $$
declare
  v_before int; v_after int; v_subs int; v_result jsonb; v_roles int; v_teaching int;
  v_t3 text := current_setting('t.t3');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(v_t3), true);
  set local role authenticated;
  select count(*) into v_before from public.lesson_content where lesson_id = current_setting('t.les_a')::uuid;
  reset role;

  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.sa1')), true);
  set local role authenticated;
  v_result := public.deactivate_staff(v_t3::uuid);
  reset role;

  perform set_config('request.jwt.claims', pg_temp.claims(v_t3), true);
  set local role authenticated;
  select count(*) into v_after from public.lesson_content where lesson_id = current_setting('t.les_a')::uuid;
  select count(*) into v_subs from public.assignment_submissions;
  reset role;
  select count(*) into v_roles from public.user_roles where user_id = v_t3::uuid;
  select count(*) into v_teaching from public.course_teachers where user_id = v_t3::uuid;

  perform pg_temp.check('deactivate: removes all roles and course assignments',
    v_roles = 0 and v_teaching = 0 and v_result -> 'roles' = '["teacher"]'::jsonb and (v_result ->> 'courses')::int = 1, v_result::text);
  perform pg_temp.check('deactivate: course content and submissions close at once',
    v_before = 1 and v_after = 0 and v_subs = 0, v_before || ' -> ' || v_after || ', ' || v_subs || ' submissions');
  perform pg_temp.check('audit: the deactivation is logged',
    exists (select 1 from public.audit_log where action = 'staff.deactivated' and target_id = v_t3
      and actor_id = current_setting('t.sa1')::uuid), null);
exception when others then
  reset role;
  perform pg_temp.check('deactivate: removes all roles and course assignments', false, sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.sa1')), true);
  set local role authenticated;
  perform public.deactivate_staff(current_setting('t.s1')::uuid);
  reset role;
  perform pg_temp.check('deactivate: refuses someone who is not staff', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('deactivate: refuses someone who is not staff', sqlerrm = 'not_staff', sqlerrm);
end $$;

-- ============================================================================
-- Audit log: super admin only
-- ============================================================================
do $$
declare
  v_admin int; v_super int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  select count(*) into v_admin from public.audit_log;
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.sa1')), true);
  set local role authenticated;
  select count(*) into v_super from public.audit_log where action in ('submission.reviewed', 'question.replied', 'staff.deactivated');
  reset role;
  perform pg_temp.check('audit: only the super admin reads the log', v_admin = 0 and v_super >= 4, v_admin || ' / ' || v_super);
exception when others then
  reset role;
  perform pg_temp.check('audit: only the super admin reads the log', false, sqlerrm);
end $$;

-- ============================================================================
-- Result
-- ============================================================================
reset role;

select id, test, result, detail
from verify_results
order by id;

rollback;
