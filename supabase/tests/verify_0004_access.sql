-- verify_0004_access.sql
-- Run AFTER supabase/migrations/0004_access.sql, in the Supabase SQL editor.
--
-- Everything happens inside one transaction that is rolled back at the end,
-- so nothing is saved. Do not change the final `rollback;` to `commit;`.
-- The result is one table. Every row should say PASS.
--
-- People (all fake, all rolled back):
--   s1, s2  a linked couple
--   s3      unrelated student
--   s4, s5  students who link after s4 has requested
--   s6      registers with a course chosen on the form
--   t1      teacher of course A;  t2 teacher of course B
--   a1      admin;  sa1 super admin
-- Every token carries user_metadata {"role": "super_admin"}, which must be ignored.
--
-- Content: course A (published) with lesson A1 (published, with a file) and
-- A2 (draft); course B (published) with lesson B1; course D (draft).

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
begin
  foreach v_name in array array['s1', 's2', 's3', 's4', 's5', 't1', 't2', 'a1', 'sa1'] loop
    v_id := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
      v_name || '-' || v_run || '@verify.invalid', now(), '{}'::jsonb,
      jsonb_build_object('full_name', 'Test ' || v_name, 'locale', 'en', 'role', 'super_admin'), now(), now());
    perform set_config('t.' || v_name, v_id::text, true);
  end loop;
  perform set_config('t.run', v_run, true);

  insert into public.user_roles (user_id, role) values
    (current_setting('t.t1')::uuid, 'teacher'),
    (current_setting('t.t2')::uuid, 'teacher'),
    (current_setting('t.a1')::uuid, 'admin'),
    (current_setting('t.sa1')::uuid, 'super_admin');

  -- s1 and s2 are a couple.
  insert into public.couples (id) values (gen_random_uuid()) returning id into v_couple;
  update public.profiles set couple_id = v_couple
    where id in (current_setting('t.s1')::uuid, current_setting('t.s2')::uuid);

  insert into public.course_types (slug, title_am, title_en, published)
    values ('verify4-' || v_run, 'ሙከራ', 'Verify', true) returning id into v_type;
  insert into public.instructors (name_am, name_en) values ('መምህር', 'Teacher') returning id into v_ins;

  foreach v_name in array array['a', 'b', 'd'] loop
    insert into public.courses (type_id, instructor_id, slug, title_am, title_en, published)
      values (v_type, v_ins, 'verify4-' || v_name || '-' || v_run, 'ሀ', upper(v_name), v_name <> 'd')
      returning id into v_id;
    perform set_config('t.course_' || v_name, v_id::text, true);
    insert into public.phases (course_id, title_am, title_en) values (v_id, 'ክፍል', 'Phase') returning id into v_id;
    perform set_config('t.ph_' || v_name, v_id::text, true);
  end loop;

  insert into public.lessons (phase_id, title_am, title_en, published)
    values (current_setting('t.ph_a')::uuid, 'ት', 'A1', true) returning id into v_id;
  perform set_config('t.les_a1', v_id::text, true);
  insert into public.lessons (phase_id, title_am, title_en, published)
    values (current_setting('t.ph_a')::uuid, 'ት', 'A2', false) returning id into v_id;
  perform set_config('t.les_a2', v_id::text, true);
  insert into public.lessons (phase_id, title_am, title_en, published)
    values (current_setting('t.ph_b')::uuid, 'ት', 'B1', true) returning id into v_id;
  perform set_config('t.les_b1', v_id::text, true);

  insert into public.lesson_content (lesson_id, video_id) values
    (current_setting('t.les_a1')::uuid, 'dQw4w9WgXcQ'),
    (current_setting('t.les_a2')::uuid, 'dQw4w9WgXcQ'),
    (current_setting('t.les_b1')::uuid, 'dQw4w9WgXcQ');
  insert into public.exercises (lesson_id, question_am, question_en, options)
    values (current_setting('t.les_a1')::uuid, 'ጥ', 'Q', '[{"am": "ሀ", "en": "a"}, {"am": "ለ", "en": "b"}]')
    returning id into v_id;
  insert into public.exercise_keys (exercise_id, correct_index) values (v_id, 0);

  insert into public.course_teachers (course_id, user_id) values
    (current_setting('t.course_a')::uuid, current_setting('t.t1')::uuid),
    (current_setting('t.course_b')::uuid, current_setting('t.t2')::uuid);

  perform pg_temp.check('setup: accounts, couple and courses created', true, 'run ' || v_run);
exception when others then
  perform pg_temp.check('setup: accounts, couple and courses created', false, sqlerrm);
end $$;

-- A lesson file in storage, uploaded by the admin.
do $$
declare
  v_a1 text := current_setting('t.les_a1');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  insert into storage.objects (bucket_id, name) values ('lesson-files', v_a1 || '/notes.pdf');
  reset role;
exception when others then
  reset role;
  perform pg_temp.check('setup: lesson file uploaded', false, sqlerrm);
end $$;

-- ============================================================================
-- Structure and grants
-- ============================================================================
do $$
begin
  perform pg_temp.check('structure: RLS is on for course_access',
    (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relname = 'course_access'), null);
  perform pg_temp.check('grants: signed-in users can only read course_access',
    has_table_privilege('authenticated', 'public.course_access', 'SELECT')
      and not has_table_privilege('authenticated', 'public.course_access', 'INSERT')
      and not has_table_privilege('authenticated', 'public.course_access', 'UPDATE')
      and not has_table_privilege('authenticated', 'public.course_access', 'DELETE'), null);
end $$;

do $$
declare
  v_bad text;
begin
  select string_agg(f, ', ') into v_bad
  from unnest(array[
    'public.has_access(uuid)', 'public.request_course(uuid)', 'public.decide_access(uuid[], text, text)',
    'public.create_access_request(uuid, uuid, uuid, text)', 'public.share_access_with_partner()',
    'public.apply_signup_course_request()'
  ]) f
  where has_function_privilege('anon', f, 'EXECUTE');
  perform pg_temp.check('grants: anon cannot run any of the new functions', v_bad is null, coalesce('can run: ' || v_bad, 'ok'));

  select string_agg(f, ', ') into v_bad
  from unnest(array[
    'public.create_access_request(uuid, uuid, uuid, text)', 'public.share_access_with_partner()',
    'public.apply_signup_course_request()'
  ]) f
  where has_function_privilege('authenticated', f, 'EXECUTE');
  perform pg_temp.check('grants: signed-in users cannot run internal functions', v_bad is null, coalesce('can run: ' || v_bad, 'ok'));

  select string_agg(p.proname, ', ') into v_bad
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prosecdef
    and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%');
  perform pg_temp.check('structure: every SECURITY DEFINER function has a fixed search_path', v_bad is null, coalesce('missing: ' || v_bad, 'ok'));
end $$;

do $$
declare
  v_n int;
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  select count(*) into v_n from public.course_access;
  reset role;
  perform pg_temp.check('anon: cannot read course_access', false, v_n || ' rows');
exception when others then
  reset role;
  perform pg_temp.check('anon: cannot read course_access', sqlerrm like '%permission denied%', sqlerrm);
end $$;

-- ============================================================================
-- Requests
-- ============================================================================
do $$
declare
  v_course uuid := current_setting('t.course_a');
  v_s1 uuid := current_setting('t.s1');
  v_s2 uuid := current_setting('t.s2');
  v_status text;
  v_again text;
  v_rows text;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(v_s1::text), true);
  set local role authenticated;
  v_status := public.request_course(v_course);
  v_again := public.request_course(v_course);
  reset role;
  select string_agg(case user_id when v_s1 then 's1' when v_s2 then 's2' else '?' end || ':' || status, ',' order by user_id = v_s2)
    into v_rows from public.course_access where course_id = v_course;
  perform pg_temp.check('request: creates pending for the student and their partner', v_rows = 's1:pending,s2:pending', v_rows);
  perform pg_temp.check('request: asking twice changes nothing', v_status = 'pending' and v_again = 'pending', v_again);
  perform pg_temp.check('request: written to the audit log',
    (select count(*) from public.audit_log where action = 'access.requested' and actor_id = v_s1
       and details ->> 'course_id' = v_course::text) = 2, null);
exception when others then
  reset role;
  perform pg_temp.check('request: creates pending for the student and their partner', false, sqlerrm);
end $$;

do $$
declare
  v_course uuid := current_setting('t.course_d');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s3')), true);
  set local role authenticated;
  perform public.request_course(v_course);
  reset role;
  perform pg_temp.check('request: a draft course cannot be requested', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('request: a draft course cannot be requested', sqlerrm = 'course_not_found', sqlerrm);
end $$;

do $$
declare
  v_course uuid := current_setting('t.course_a');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t2')), true);
  set local role authenticated;
  perform public.request_course(v_course);
  reset role;
  perform pg_temp.check('request: staff do not request', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('request: staff do not request', sqlerrm = 'staff_has_access', sqlerrm);
end $$;

do $$
declare
  v_course uuid := current_setting('t.course_a');
  v_s1 uuid := current_setting('t.s1');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(v_s1::text), true);
  set local role authenticated;
  insert into public.course_access (user_id, course_id, status) values (v_s1, current_setting('t.course_b')::uuid, 'approved');
  reset role;
  perform pg_temp.check('student: cannot write course_access directly', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('student: cannot write course_access directly', sqlerrm like '%permission denied%', sqlerrm);
end $$;

do $$
declare
  v_course uuid := current_setting('t.course_a');
  v_s1 uuid := current_setting('t.s1');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(v_s1::text), true);
  set local role authenticated;
  update public.course_access set status = 'approved' where user_id = v_s1;
  reset role;
  perform pg_temp.check('student: cannot approve themselves', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('student: cannot approve themselves', sqlerrm like '%permission denied%', sqlerrm);
end $$;

do $$
declare
  v_ids uuid[];
begin
  select array_agg(id) into v_ids from public.course_access where course_id = current_setting('t.course_a')::uuid;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  perform public.decide_access(v_ids, 'approved');
  reset role;
  perform pg_temp.check('student: cannot use decide_access', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('student: cannot use decide_access', sqlerrm = 'forbidden', sqlerrm);
end $$;

do $$
declare
  v_ids uuid[];
begin
  select array_agg(id) into v_ids from public.course_access where course_id = current_setting('t.course_a')::uuid;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t1')), true);
  set local role authenticated;
  perform public.decide_access(v_ids, 'approved');
  reset role;
  perform pg_temp.check('teacher: cannot approve, even in their own course', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('teacher: cannot approve, even in their own course', sqlerrm = 'forbidden', sqlerrm);
end $$;

-- ============================================================================
-- Who sees which requests
-- ============================================================================
do $$
declare
  v_s1n int; v_s3n int; v_t1n int; v_t2n int; v_a1n int;
  v_course uuid := current_setting('t.course_a');
  v_s1 text := current_setting('t.s1'); v_s3 text := current_setting('t.s3');
  v_t1 text := current_setting('t.t1'); v_t2 text := current_setting('t.t2'); v_a1 text := current_setting('t.a1');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(v_s1), true);
  set local role authenticated;
  select count(*) into v_s1n from public.course_access where course_id = v_course;
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(v_s3), true);
  set local role authenticated;
  select count(*) into v_s3n from public.course_access where course_id = v_course;
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(v_t1), true);
  set local role authenticated;
  select count(*) into v_t1n from public.course_access where course_id = v_course;
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(v_t2), true);
  set local role authenticated;
  select count(*) into v_t2n from public.course_access where course_id = v_course;
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(v_a1), true);
  set local role authenticated;
  select count(*) into v_a1n from public.course_access where course_id = v_course;
  reset role;
  perform pg_temp.check('student: sees own and partner''s requests', v_s1n = 2, v_s1n || ' rows');
  perform pg_temp.check('unrelated student: sees none of them', v_s3n = 0, v_s3n || ' rows');
  perform pg_temp.check('teacher: sees requests for their own course only', v_t1n = 2 and v_t2n = 0, v_t1n || ' / ' || v_t2n);
  perform pg_temp.check('admin: sees all requests', v_a1n = 2, v_a1n || ' rows');
exception when others then
  reset role;
  perform pg_temp.check('reading requests', false, sqlerrm);
end $$;

-- ============================================================================
-- Pending: no content yet
-- ============================================================================
do $$
declare
  v_n int;
  v_access boolean;
  v_course uuid := current_setting('t.course_a');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  select count(*) into v_n from public.lesson_content;
  v_access := public.has_access(v_course);
  reset role;
  perform pg_temp.check('pending: no lesson content and no access', v_n = 0 and not v_access, v_n || ' rows');
exception when others then
  reset role;
  perform pg_temp.check('pending: no lesson content and no access', false, sqlerrm);
end $$;

-- ============================================================================
-- Approve one partner
-- ============================================================================
do $$
declare
  v_id uuid;
  v_n int;
  v_a1 uuid := current_setting('t.a1');
begin
  select id into v_id from public.course_access
    where course_id = current_setting('t.course_a')::uuid and user_id = current_setting('t.s1')::uuid;
  perform set_config('t.req_s1', v_id::text, true);
  perform set_config('request.jwt.claims', pg_temp.claims(v_a1::text), true);
  set local role authenticated;
  v_n := public.decide_access(array[v_id], 'approved');
  reset role;
  perform pg_temp.check('admin: approves one partner',
    v_n = 1 and (select status = 'approved' and decided_by = v_a1 and decided_at is not null
                 from public.course_access where id = v_id), null);
  perform pg_temp.check('audit: the approval is logged with the admin as actor',
    exists (select 1 from public.audit_log where action = 'access.approved' and actor_id = v_a1 and target_id = v_id::text), null);
exception when others then
  reset role;
  perform pg_temp.check('admin: approves one partner', false, sqlerrm);
end $$;

do $$
declare
  v_la1 uuid := current_setting('t.les_a1'); v_la2 uuid := current_setting('t.les_a2'); v_lb1 uuid := current_setting('t.les_b1');
  v_content text; v_ex int; v_keys int; v_files int; v_partner int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  select string_agg(n, ',' order by n) into v_content
    from (values ('A1', v_la1), ('A2', v_la2), ('B1', v_lb1)) x(n, id)
    where exists (select 1 from public.lesson_content c where c.lesson_id = x.id);
  select count(*) into v_ex from public.exercises where lesson_id = v_la1;
  select count(*) into v_keys from public.exercise_keys;
  select count(*) into v_files from storage.objects where bucket_id = 'lesson-files' and name like v_la1::text || '/%';
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s2')), true);
  set local role authenticated;
  select count(*) into v_partner from public.lesson_content;
  reset role;
  perform pg_temp.check('approved: reads published lessons of that course only', v_content = 'A1', v_content);
  perform pg_temp.check('approved: sees the exercises, never the answers', v_ex = 1 and v_keys = 0, v_ex || ' / ' || v_keys);
  perform pg_temp.check('approved: opens the lesson''s files', v_files = 1, v_files || ' files');
  perform pg_temp.check('partner still pending: reads nothing', v_partner = 0, v_partner || ' rows');
exception when others then
  reset role;
  perform pg_temp.check('approved: reads the course', false, sqlerrm);
end $$;

-- ============================================================================
-- Reject the partner; no re-request
-- ============================================================================
do $$
declare
  v_id uuid;
  v_course uuid := current_setting('t.course_a');
  v_status text;
begin
  select id into v_id from public.course_access where course_id = v_course and user_id = current_setting('t.s2')::uuid;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  perform public.decide_access(array[v_id], 'rejected', 'Please call us');
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s2')), true);
  set local role authenticated;
  v_status := public.request_course(v_course);
  reset role;
  perform pg_temp.check('rejected: asking again does not reopen the request', v_status = 'rejected', v_status);
exception when others then
  reset role;
  perform pg_temp.check('rejected: asking again does not reopen the request', false, sqlerrm);
end $$;

do $$
declare
  v_id uuid := nullif(current_setting('t.req_s1', true), '');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  perform public.decide_access(array[v_id], 'rejected');
  reset role;
  perform pg_temp.check('rules: an approved request cannot be "rejected" (only revoked)', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('rules: an approved request cannot be "rejected" (only revoked)', sqlerrm = 'invalid_transition', sqlerrm);
end $$;

-- ============================================================================
-- Revoke closes at once; re-approve opens again
-- ============================================================================
do $$
declare
  v_id uuid := nullif(current_setting('t.req_s1', true), '');
  v_course uuid := current_setting('t.course_a');
  v_after_revoke int; v_files int; v_after_reapprove int; v_access boolean;
  v_a1 text := current_setting('t.a1'); v_s1 text := current_setting('t.s1');
begin
  perform set_config('request.jwt.claims', pg_temp.claims(v_a1), true);
  set local role authenticated;
  perform public.decide_access(array[v_id], 'revoked');
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(v_s1), true);
  set local role authenticated;
  select count(*) into v_after_revoke from public.lesson_content;
  select count(*) into v_files from storage.objects where bucket_id = 'lesson-files';
  v_access := public.has_access(v_course);
  reset role;
  perform pg_temp.check('revoked: lessons and files close immediately',
    v_after_revoke = 0 and v_files = 0 and not v_access, v_after_revoke || ' / ' || v_files);

  perform set_config('request.jwt.claims', pg_temp.claims(v_a1), true);
  set local role authenticated;
  perform public.decide_access(array[v_id], 'approved');
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(v_s1), true);
  set local role authenticated;
  select count(*) into v_after_reapprove from public.lesson_content;
  reset role;
  perform pg_temp.check('re-approved: lessons open again', v_after_reapprove = 1, v_after_reapprove || ' rows');
exception when others then
  reset role;
  perform pg_temp.check('revoked: lessons and files close immediately', false, sqlerrm);
end $$;

do $$
declare
  v_id uuid := nullif(current_setting('t.req_s1', true), '');
  v_n int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.sa1')), true);
  set local role authenticated;
  v_n := public.decide_access(array[v_id], 'revoked');
  reset role;
  perform pg_temp.check('super admin: can also decide', v_n = 1, null);
exception when others then
  reset role;
  perform pg_temp.check('super admin: can also decide', false, sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  perform public.decide_access(array[nullif(current_setting('t.req_s1', true), '')::uuid, gen_random_uuid()], 'approved');
  reset role;
  perform pg_temp.check('rules: an unknown request id fails the whole decision', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('rules: an unknown request id fails the whole decision',
    sqlerrm = 'request_not_found'
      and (select status from public.course_access where id = nullif(current_setting('t.req_s1', true), '')::uuid) = 'revoked', sqlerrm);
end $$;

-- ============================================================================
-- Linking later shares the requests
-- ============================================================================
do $$
declare
  v_course uuid := current_setting('t.course_b');
  v_s4 text := current_setting('t.s4');
  v_s5 uuid := current_setting('t.s5');
  v_code text;
  v_status text;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(v_s4), true);
  set local role authenticated;
  perform public.request_course(v_course);
  v_code := public.create_invite_code();
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(v_s5::text), true);
  set local role authenticated;
  perform public.join_couple(v_code);
  reset role;
  select status into v_status from public.course_access where user_id = v_s5 and course_id = v_course;
  perform pg_temp.check('linking: the new partner gets a pending request for the same course', v_status = 'pending', v_status);
exception when others then
  reset role;
  perform pg_temp.check('linking: the new partner gets a pending request for the same course', false, sqlerrm);
end $$;

-- ============================================================================
-- Course chosen on the register form
-- ============================================================================
do $$
declare
  v_id uuid := gen_random_uuid();
  v_bad uuid := gen_random_uuid();
  v_before int;
  v_after text;
  v_bad_rows int;
begin
  insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
    's6-' || current_setting('t.run') || '@verify.invalid', null, '{}'::jsonb,
    jsonb_build_object('full_name', 'Test s6', 'locale', 'am', 'course_request', current_setting('t.course_a')),
    now(), now());
  select count(*) into v_before from public.course_access where user_id = v_id;
  update auth.users set email_confirmed_at = now() where id = v_id;
  select status into v_after from public.course_access where user_id = v_id and course_id = current_setting('t.course_a')::uuid;

  insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', v_bad, 'authenticated', 'authenticated',
    's7-' || current_setting('t.run') || '@verify.invalid', now(), '{}'::jsonb,
    jsonb_build_object('full_name', 'Test s7', 'course_request', current_setting('t.course_d')), now(), now());
  select count(*) into v_bad_rows from public.course_access where user_id = v_bad;

  perform pg_temp.check('signup course: no request before the email is confirmed', v_before = 0, null);
  perform pg_temp.check('signup course: pending once the email is confirmed', v_after = 'pending', v_after);
  perform pg_temp.check('signup course: a draft course is ignored and sign-up still works', v_bad_rows = 0, null);
exception when others then
  perform pg_temp.check('signup course: pending once the email is confirmed', false, sqlerrm);
end $$;

-- ============================================================================
-- Result
-- ============================================================================
reset role;

select id, test, result, detail
from verify_results
order by id;

rollback;
