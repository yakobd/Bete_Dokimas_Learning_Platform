-- verify_0001_accounts.sql
-- Run AFTER supabase/migrations/0001_accounts.sql, in the Supabase SQL editor.
--
-- Everything happens inside one transaction that is rolled back at the end,
-- so nothing is saved: the test accounts below never really exist.
-- Do not change the final `rollback;` to `commit;`.
--
-- The result is one table. Every row should say PASS.
--
-- People in this test (all fake, all rolled back):
--   s1   student; creates an invite code
--   s2   s1's partner; registers with s1's code, then confirms the email
--   s3   unrelated student
--   s4   another student, used for the "third person" and join tests
--   t1   teacher
--   a1   admin
--   sa1  super admin
-- Every one of them also carries user_metadata {"role": "super_admin"} in
-- their token, to prove that metadata is ignored.
--
-- Not covered yet: teachers' access to their own courses (Phase 2).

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

-- JWT claims for a signed-in user, with a forged metadata role.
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
-- Setup (as the database owner)
-- ============================================================================
do $$
declare
  v_run text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  v_name text;
  v_id uuid;
begin
  foreach v_name in array array['s1', 's3', 's4', 't1', 'a1', 'sa1'] loop
    v_id := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values (
      '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
      v_name || '-' || v_run || '@verify.invalid', now(),
      '{}'::jsonb,
      jsonb_build_object('full_name', 'Test ' || v_name, 'phone', '+251900000000', 'locale', 'en', 'role', 'super_admin'),
      now(), now());
    perform set_config('t.' || v_name, v_id::text, true);
  end loop;

  insert into public.user_roles (user_id, role) values
    (current_setting('t.t1')::uuid, 'teacher'),
    (current_setting('t.a1')::uuid, 'admin'),
    (current_setting('t.sa1')::uuid, 'super_admin');

  perform set_config('t.run', v_run, true);
  perform pg_temp.check('setup: test accounts created', true, 'run ' || v_run);
exception when others then
  perform pg_temp.check('setup: test accounts created', false, sqlerrm);
end $$;

-- ============================================================================
-- Database structure
-- ============================================================================
do $$
declare
  v_missing text;
begin
  select string_agg(t, ', ') into v_missing
  from unnest(array['couples', 'profiles', 'user_roles', 'audit_log']) t
  where not exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = t and c.relrowsecurity
  );
  perform pg_temp.check('structure: RLS is on for every table', v_missing is null, coalesce('missing: ' || v_missing, 'all 4'));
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
    'public.is_super_admin()', 'public.is_admin()', 'public.my_couple_id()', 'public.partner_id()',
    'public.create_invite_code()', 'public.join_couple(text)', 'public.set_role(uuid, text, boolean)',
    'public.write_audit(uuid, text, text, text, jsonb)', 'public.link_partner(uuid, text)',
    'public.generate_invite_code()', 'public.apply_signup_partner_code(uuid, text)',
    'public.handle_new_user()', 'public.handle_user_updated()'
  ]) f
  where has_function_privilege('anon', f, 'EXECUTE');
  perform pg_temp.check('grants: anon cannot run any of these functions', v_bad is null, coalesce('can run: ' || v_bad, 'ok'));
end $$;

do $$
declare
  v_bad text;
begin
  select string_agg(f, ', ') into v_bad
  from unnest(array[
    'public.write_audit(uuid, text, text, text, jsonb)', 'public.link_partner(uuid, text)',
    'public.generate_invite_code()', 'public.apply_signup_partner_code(uuid, text)',
    'public.handle_new_user()', 'public.handle_user_updated()', 'public.enforce_couple_size()'
  ]) f
  where has_function_privilege('authenticated', f, 'EXECUTE');
  perform pg_temp.check('grants: signed-in users cannot run internal functions', v_bad is null, coalesce('can run: ' || v_bad, 'ok'));
end $$;

-- ============================================================================
-- Sign-up trigger
-- ============================================================================
do $$
declare
  v_ok boolean;
begin
  select count(*) = 6 and bool_and(p.full_name like 'Test %' and p.phone = '+251900000000' and p.preferred_locale = 'en' and p.email like '%@verify.invalid')
  into v_ok
  from public.profiles p
  where p.email like '%-' || current_setting('t.run') || '@verify.invalid';
  perform pg_temp.check('signup: a profile is created from the sign-up details', coalesce(v_ok, false), null);
end $$;

do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.user_roles r
  join public.profiles p on p.id = r.user_id
  where p.id in (current_setting('t.s1')::uuid, current_setting('t.s3')::uuid, current_setting('t.s4')::uuid);
  perform pg_temp.check('signup: metadata role "super_admin" does not create a role', v_n = 0, v_n || ' role rows for students');
end $$;

-- ============================================================================
-- Invite code and sign-up with a partner code
-- ============================================================================
do $$
declare
  v_code text;
  v_again text;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  v_code := public.create_invite_code();
  v_again := public.create_invite_code();
  reset role;
  perform set_config('t.code1', v_code, true);
  perform pg_temp.check('invite: student creates a code (XXXX-XXXX), the same one each time',
    v_code ~ '^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$' and v_code = v_again, v_code);
exception when others then
  reset role;
  perform pg_temp.check('invite: student creates a code (XXXX-XXXX), the same one each time', false, sqlerrm);
end $$;

-- s2 registers with s1's code (typed in lower case) but has not confirmed yet.
do $$
declare
  v_id uuid := gen_random_uuid();
  v_couple uuid;
begin
  insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
    's2-' || current_setting('t.run') || '@verify.invalid', null, '{}'::jsonb,
    jsonb_build_object('full_name', 'Test s2', 'phone', '+251900000000', 'locale', 'am',
      'partner_code', lower(current_setting('t.code1'))),
    now(), now());
  perform set_config('t.s2', v_id::text, true);
  select couple_id into v_couple from public.profiles where id = v_id;
  perform pg_temp.check('signup code: not used before the email is confirmed', v_couple is null, null);
exception when others then
  perform pg_temp.check('signup code: not used before the email is confirmed', false, sqlerrm);
end $$;

do $$
declare
  v_s1_couple uuid;
  v_s2_couple uuid;
  v_code text;
begin
  update auth.users set email_confirmed_at = now() where id = current_setting('t.s2')::uuid;
  select couple_id into v_s1_couple from public.profiles where id = current_setting('t.s1')::uuid;
  select couple_id into v_s2_couple from public.profiles where id = current_setting('t.s2')::uuid;
  select invite_code into v_code from public.couples where id = v_s1_couple;
  perform pg_temp.check('signup code: links the partners once the email is confirmed',
    v_s1_couple is not null and v_s1_couple = v_s2_couple, null);
  perform pg_temp.check('signup code: the code stops working once used', v_code is null, coalesce(v_code, 'cleared'));
  perform set_config('t.couple1', v_s1_couple::text, true);
exception when others then
  perform pg_temp.check('signup code: links the partners once the email is confirmed', false, sqlerrm);
end $$;

-- ============================================================================
-- Anonymous visitors
-- ============================================================================
do $$
declare
  v_table text;
  v_n int;
begin
  foreach v_table in array array['profiles', 'couples', 'user_roles', 'audit_log'] loop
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

-- ============================================================================
-- Students and partners
-- ============================================================================
do $$
declare
  v_ids uuid[];
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  select array_agg(id order by id) into v_ids from public.profiles;
  reset role;
  perform pg_temp.check('student: sees own and partner''s profile, nobody else',
    cardinality(v_ids) = 2
      and current_setting('t.s1')::uuid = any (v_ids)
      and current_setting('t.s2')::uuid = any (v_ids),
    cardinality(v_ids) || ' rows');
exception when others then
  reset role;
  perform pg_temp.check('student: sees own and partner''s profile, nobody else', false, sqlerrm);
end $$;

do $$
declare
  v_partner uuid;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s2')), true);
  set local role authenticated;
  v_partner := public.partner_id();
  reset role;
  perform pg_temp.check('partner: partner_id() is the other member', v_partner = current_setting('t.s1')::uuid, null);
exception when others then
  reset role;
  perform pg_temp.check('partner: partner_id() is the other member', false, sqlerrm);
end $$;

do $$
declare
  v_n int;
  v_couples int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s3')), true);
  set local role authenticated;
  select count(*) into v_n from public.profiles;
  select count(*) into v_couples from public.couples;
  reset role;
  perform pg_temp.check('unrelated student: sees only own profile and no couples', v_n = 1 and v_couples = 0,
    v_n || ' profiles, ' || v_couples || ' couples');
exception when others then
  reset role;
  perform pg_temp.check('unrelated student: sees only own profile and no couples', false, sqlerrm);
end $$;

do $$
declare
  v_n int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  select count(*) into v_n from public.couples;
  reset role;
  perform pg_temp.check('student: sees own couple only', v_n = 1, v_n || ' rows');
exception when others then
  reset role;
  perform pg_temp.check('student: sees own couple only', false, sqlerrm);
end $$;

do $$
declare
  v_n int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  update public.profiles set full_name = 'Renamed s1', phone = '+251911111111', preferred_locale = 'am'
    where id = current_setting('t.s1')::uuid;
  get diagnostics v_n = row_count;
  reset role;
  perform pg_temp.check('student: can edit own name, phone and language', v_n = 1, v_n || ' rows');
exception when others then
  reset role;
  perform pg_temp.check('student: can edit own name, phone and language', false, sqlerrm);
end $$;

do $$
declare
  v_n int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  update public.profiles set full_name = 'Hacked' where id in (current_setting('t.s2')::uuid, current_setting('t.s3')::uuid);
  get diagnostics v_n = row_count;
  reset role;
  perform pg_temp.check('student: cannot edit partner''s or anyone else''s profile', v_n = 0, v_n || ' rows changed');
exception when others then
  reset role;
  perform pg_temp.check('student: cannot edit partner''s or anyone else''s profile', false, sqlerrm);
end $$;

do $$
declare
  v_col text;
begin
  foreach v_col in array array['couple_id', 'email'] loop
    begin
      perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s3')), true);
      set local role authenticated;
      if v_col = 'couple_id' then
        update public.profiles set couple_id = current_setting('t.couple1')::uuid where id = current_setting('t.s3')::uuid;
      else
        update public.profiles set email = 'x@example.com' where id = current_setting('t.s3')::uuid;
      end if;
      reset role;
      perform pg_temp.check('student: cannot change own ' || v_col, false, 'update was allowed');
    exception when others then
      reset role;
      perform pg_temp.check('student: cannot change own ' || v_col, sqlerrm like '%permission denied%', sqlerrm);
    end;
  end loop;
end $$;

do $$
declare
  v_n int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  update public.couples set wedding_date = date '2027-01-24' where id = current_setting('t.couple1')::uuid;
  get diagnostics v_n = row_count;
  reset role;
  perform pg_temp.check('student: can set own couple''s wedding date', v_n = 1, v_n || ' rows');
exception when others then
  reset role;
  perform pg_temp.check('student: can set own couple''s wedding date', false, sqlerrm);
end $$;

do $$
declare
  v_n int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s3')), true);
  set local role authenticated;
  update public.couples set wedding_date = date '2030-01-01' where id = current_setting('t.couple1')::uuid;
  get diagnostics v_n = row_count;
  reset role;
  perform pg_temp.check('unrelated student: cannot change another couple', v_n = 0, v_n || ' rows changed');
exception when others then
  reset role;
  perform pg_temp.check('unrelated student: cannot change another couple', false, sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  update public.couples set invite_code = 'AAAA-BBBB' where id = current_setting('t.couple1')::uuid;
  reset role;
  perform pg_temp.check('student: cannot set an invite code directly', false, 'update was allowed');
exception when others then
  reset role;
  perform pg_temp.check('student: cannot set an invite code directly', sqlerrm like '%permission denied%', sqlerrm);
end $$;

-- ============================================================================
-- Roles cannot be self-assigned
-- ============================================================================
do $$
declare
  v_super boolean;
  v_admin boolean;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  v_super := public.is_super_admin();
  v_admin := public.is_admin();
  reset role;
  perform pg_temp.check('student: a forged metadata role does not make them admin', not v_super and not v_admin, null);
exception when others then
  reset role;
  perform pg_temp.check('student: a forged metadata role does not make them admin', false, sqlerrm);
end $$;

do $$
declare
  v_who text;
begin
  foreach v_who in array array['s1', 't1', 'a1'] loop
    begin
      perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.' || v_who)), true);
      set local role authenticated;
      insert into public.user_roles (user_id, role) values (current_setting('t.' || v_who)::uuid, 'super_admin');
      reset role;
      perform pg_temp.check(v_who || ': cannot insert into user_roles', false, 'insert was allowed');
    exception when others then
      reset role;
      perform pg_temp.check(v_who || ': cannot insert into user_roles', sqlerrm like '%permission denied%', sqlerrm);
    end;
  end loop;
end $$;

do $$
declare
  v_who text;
begin
  foreach v_who in array array['s1', 't1', 'a1'] loop
    begin
      perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.' || v_who)), true);
      set local role authenticated;
      perform public.set_role(current_setting('t.s3')::uuid, 'admin', true);
      reset role;
      perform pg_temp.check(v_who || ': cannot change roles with set_role()', false, 'set_role was allowed');
    exception when others then
      reset role;
      perform pg_temp.check(v_who || ': cannot change roles with set_role()', sqlerrm = 'forbidden', sqlerrm);
    end;
  end loop;
end $$;

-- ============================================================================
-- Teacher, admin and super admin
-- ============================================================================
do $$
declare
  v_n int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.t1')), true);
  set local role authenticated;
  select count(*) into v_n from public.profiles;
  reset role;
  perform pg_temp.check('teacher: sees only own profile (no courses yet)', v_n = 1, v_n || ' rows');
exception when others then
  reset role;
  perform pg_temp.check('teacher: sees only own profile (no courses yet)', false, sqlerrm);
end $$;

do $$
declare
  v_profiles int;
  v_roles int;
  v_audit int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  select count(*) into v_profiles from public.profiles where email like '%-' || current_setting('t.run') || '@verify.invalid';
  select count(*) into v_roles from public.user_roles r
    where r.user_id in (current_setting('t.t1')::uuid, current_setting('t.a1')::uuid, current_setting('t.sa1')::uuid);
  select count(*) into v_audit from public.audit_log;
  reset role;
  perform pg_temp.check('admin: sees all profiles and staff roles', v_profiles = 7 and v_roles = 3,
    v_profiles || ' profiles, ' || v_roles || ' roles');
  perform pg_temp.check('admin: cannot read the audit log', v_audit = 0, v_audit || ' rows');
exception when others then
  reset role;
  perform pg_temp.check('admin: sees all profiles and staff roles', false, sqlerrm);
end $$;

do $$
declare
  v_is_teacher boolean;
  v_audit int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.sa1')), true);
  set local role authenticated;
  perform public.set_role(current_setting('t.s3')::uuid, 'teacher', true);
  select exists (select 1 from public.user_roles where user_id = current_setting('t.s3')::uuid and role = 'teacher') into v_is_teacher;
  select count(*) into v_audit from public.audit_log
    where action = 'role.granted' and target_id = current_setting('t.s3') and actor_id = current_setting('t.sa1')::uuid;
  reset role;
  perform pg_temp.check('super admin: can grant a role, and it is logged', v_is_teacher and v_audit = 1,
    'teacher=' || v_is_teacher || ', audit rows=' || v_audit);
exception when others then
  reset role;
  perform pg_temp.check('super admin: can grant a role, and it is logged', false, sqlerrm);
end $$;

do $$
declare
  v_still boolean;
  v_audit int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.sa1')), true);
  set local role authenticated;
  perform public.set_role(current_setting('t.s3')::uuid, 'teacher', false);
  select exists (select 1 from public.user_roles where user_id = current_setting('t.s3')::uuid and role = 'teacher') into v_still;
  select count(*) into v_audit from public.audit_log where action = 'role.revoked' and target_id = current_setting('t.s3');
  reset role;
  perform pg_temp.check('super admin: can remove a role, and it is logged', not v_still and v_audit = 1, null);
exception when others then
  reset role;
  perform pg_temp.check('super admin: can remove a role, and it is logged', false, sqlerrm);
end $$;

do $$
declare
  v_grant boolean;
begin
  foreach v_grant in array array[true, false] loop
    begin
      perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.sa1')), true);
      set local role authenticated;
      perform public.set_role(current_setting('t.sa1')::uuid, case when v_grant then 'admin' else 'super_admin' end, v_grant);
      reset role;
      perform pg_temp.check('super admin: cannot ' || case when v_grant then 'add to' else 'remove from' end || ' their own roles', false, 'allowed');
    exception when others then
      reset role;
      perform pg_temp.check('super admin: cannot ' || case when v_grant then 'add to' else 'remove from' end || ' their own roles',
        sqlerrm = 'cannot_change_own_role', sqlerrm);
    end;
  end loop;
end $$;

do $$
declare
  v_n int;
  v_s1 int;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.sa1')), true);
  set local role authenticated;
  select count(*) into v_n from public.audit_log;
  reset role;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  select count(*) into v_s1 from public.audit_log;
  reset role;
  perform pg_temp.check('audit log: super admin reads it, students do not', v_n > 0 and v_s1 = 0,
    'super admin ' || v_n || ' rows, student ' || v_s1);
exception when others then
  reset role;
  perform pg_temp.check('audit log: super admin reads it, students do not', false, sqlerrm);
end $$;

-- ============================================================================
-- Joining a couple after sign-up
-- ============================================================================
do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s4')), true);
  set local role authenticated;
  perform public.join_couple(current_setting('t.code1'));
  reset role;
  perform pg_temp.check('join: a used code fails', false, 'join was allowed');
exception when others then
  reset role;
  perform pg_temp.check('join: a used code fails', sqlerrm = 'invalid_code', sqlerrm);
end $$;

-- Even if a full couple's code leaked back somehow, nobody can join as a third member.
do $$
begin
  update public.couples set invite_code = 'TTTT-2222' where id = current_setting('t.couple1')::uuid;
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s4')), true);
  set local role authenticated;
  perform public.join_couple('TTTT-2222');
  reset role;
  perform pg_temp.check('join: a third person cannot join a full couple', false, 'join was allowed');
exception when others then
  reset role;
  perform pg_temp.check('join: a third person cannot join a full couple', sqlerrm in ('invalid_code', 'couple_full'), sqlerrm);
end $$;

-- The database itself refuses a third member, whoever writes the row.
do $$
begin
  update public.profiles set couple_id = current_setting('t.couple1')::uuid where id = current_setting('t.s4')::uuid;
  perform pg_temp.check('database: a couple never gets a third member', false, 'update was allowed');
exception when others then
  perform pg_temp.check('database: a couple never gets a third member', sqlerrm = 'couple_full', sqlerrm);
end $$;

do $$
declare
  v_code text;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s3')), true);
  set local role authenticated;
  v_code := public.create_invite_code();
  perform set_config('t.code3', v_code, true);
  perform public.join_couple(v_code);
  reset role;
  perform pg_temp.check('join: cannot join with your own code', false, 'join was allowed');
exception when others then
  reset role;
  perform pg_temp.check('join: cannot join with your own code', sqlerrm = 'own_code', sqlerrm);
end $$;

do $$
declare
  v_code text;
  v_couple uuid;
  v_partner uuid;
begin
  -- The previous block rolled back, so s3 makes the code again.
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s3')), true);
  set local role authenticated;
  v_code := public.create_invite_code();
  reset role;

  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s4')), true);
  set local role authenticated;
  v_couple := public.join_couple(lower(replace(v_code, '-', ' ')));
  v_partner := public.partner_id();
  reset role;
  perform pg_temp.check('join: a valid code links two students (any case or spacing)',
    v_couple is not null and v_partner = current_setting('t.s3')::uuid, null);
exception when others then
  reset role;
  perform pg_temp.check('join: a valid code links two students (any case or spacing)', false, sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  perform public.create_invite_code();
  reset role;
  perform pg_temp.check('invite: someone with a partner cannot make a new code', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('invite: someone with a partner cannot make a new code', sqlerrm = 'couple_full', sqlerrm);
end $$;

-- ============================================================================
-- Result
-- ============================================================================
reset role;

select id, test, result, detail
from verify_results
order by id;

rollback;
