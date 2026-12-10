-- verify_0003_instructor_columns.sql
-- Run AFTER supabase/migrations/0003_instructor_columns.sql, in the Supabase SQL editor.
--
-- Everything happens inside one transaction that is rolled back at the end,
-- so nothing is saved. Do not change the final `rollback;` to `commit;`.
-- The result is one table. Every row should say PASS.
--
-- People: a1 (admin), t1 (teacher whose card is linked to their account),
-- s1 (student). Content: one published course by t1's instructor card.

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
begin
  foreach v_name in array array['a1', 't1', 's1'] loop
    v_id := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
      v_name || '-' || v_run || '@verify.invalid', now(), '{}'::jsonb,
      jsonb_build_object('full_name', 'Test ' || v_name, 'locale', 'en'), now(), now());
    perform set_config('t.' || v_name, v_id::text, true);
  end loop;
  insert into public.user_roles (user_id, role) values
    (current_setting('t.a1')::uuid, 'admin'),
    (current_setting('t.t1')::uuid, 'teacher');

  insert into public.course_types (slug, title_am, title_en, published)
    values ('verify3-' || v_run, 'ሙከራ', 'Verify', true) returning id into v_type;
  insert into public.instructors (user_id, name_am, name_en)
    values (current_setting('t.t1')::uuid, 'መምህር', 'Teacher One') returning id into v_ins;
  insert into public.courses (type_id, instructor_id, slug, title_am, title_en, published)
    values (v_type, v_ins, 'verify3-' || v_run, 'ሀ', 'A', true);
  perform set_config('t.ins', v_ins::text, true);
  perform pg_temp.check('setup: accounts and a published course created', true, 'run ' || v_run);
exception when others then
  perform pg_temp.check('setup: accounts and a published course created', false, sqlerrm);
end $$;

-- ============================================================================
-- Grants
-- ============================================================================
do $$
begin
  perform pg_temp.check('grants: anon cannot read instructors.user_id',
    not has_column_privilege('anon', 'public.instructors', 'user_id', 'SELECT'), null);
  perform pg_temp.check('grants: anon can read the card columns',
    has_column_privilege('anon', 'public.instructors', 'name_am', 'SELECT')
      and has_column_privilege('anon', 'public.instructors', 'photo_path', 'SELECT')
      and has_column_privilege('anon', 'public.instructors', 'bio_en', 'SELECT'), null);
  perform pg_temp.check('grants: anon still cannot change instructors',
    not has_table_privilege('anon', 'public.instructors', 'INSERT')
      and not has_table_privilege('anon', 'public.instructors', 'UPDATE')
      and not has_table_privilege('anon', 'public.instructors', 'DELETE'), null);
end $$;

-- ============================================================================
-- Visitors
-- ============================================================================
do $$
declare
  v_ins uuid := current_setting('t.ins');
  v_name text;
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  select name_en into v_name from public.instructors where id = v_ins;
  reset role;
  perform pg_temp.check('anon: still sees the instructor card of a published course', v_name = 'Teacher One', v_name);
exception when others then
  reset role;
  perform pg_temp.check('anon: still sees the instructor card of a published course', false, sqlerrm);
end $$;

do $$
declare
  v_ins uuid := current_setting('t.ins');
  v_user uuid;
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  select user_id into v_user from public.instructors where id = v_ins;
  reset role;
  perform pg_temp.check('anon: cannot read the linked account', false, 'read ' || coalesce(v_user::text, 'null'));
exception when others then
  reset role;
  perform pg_temp.check('anon: cannot read the linked account', sqlerrm like '%permission denied%', sqlerrm);
end $$;

do $$
declare
  v_n int;
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  select count(*) into v_n from public.instructors i where i.id = current_setting('t.ins')::uuid;
  reset role;
  perform pg_temp.check('anon: counting rows still works', v_n = 1, v_n || ' rows');
exception when others then
  reset role;
  perform pg_temp.check('anon: counting rows still works', false, sqlerrm);
end $$;

-- ============================================================================
-- Signed-in people (unchanged by 0003)
-- ============================================================================
do $$
declare
  v_ins uuid := current_setting('t.ins');
  v_t1 uuid := current_setting('t.t1');
  v_user uuid;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  select user_id into v_user from public.instructors where id = v_ins;
  reset role;
  perform pg_temp.check('admin: still reads the linked account (for the studio)', v_user = v_t1, null);
exception when others then
  reset role;
  perform pg_temp.check('admin: still reads the linked account (for the studio)', false, sqlerrm);
end $$;

do $$
declare
  v_ins uuid := current_setting('t.ins');
  v_t1 uuid := current_setting('t.t1');
  v_user uuid;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(v_t1::text), true);
  set local role authenticated;
  select user_id into v_user from public.instructors where id = v_ins;
  reset role;
  perform pg_temp.check('teacher: reads their own card, link included', v_user = v_t1, null);
exception when others then
  reset role;
  perform pg_temp.check('teacher: reads their own card, link included', false, sqlerrm);
end $$;

do $$
declare
  v_ins uuid := current_setting('t.ins');
  v_name text;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  select name_en into v_name from public.instructors where id = v_ins;
  reset role;
  perform pg_temp.check('student: sees the instructor card', v_name = 'Teacher One', v_name);
exception when others then
  reset role;
  perform pg_temp.check('student: sees the instructor card', false, sqlerrm);
end $$;

do $$
declare
  v_ins uuid := current_setting('t.ins');
  v_n int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  update public.instructors set user_id = null where id = v_ins;
  get diagnostics v_n = row_count;
  reset role;
  perform pg_temp.check('student: cannot change the card', v_n = 0, v_n || ' rows changed');
exception when others then
  reset role;
  perform pg_temp.check('student: cannot change the card', true, sqlerrm);
end $$;

-- ============================================================================
-- Result
-- ============================================================================
reset role;

select id, test, result, detail
from verify_results
order by id;

rollback;
