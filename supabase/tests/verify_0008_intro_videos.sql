-- verify_0008_intro_videos.sql
-- Run AFTER supabase/migrations/0008_intro_videos.sql, in the Supabase SQL editor.
--
-- Everything happens inside one transaction that is rolled back at the end,
-- so nothing is saved. Do not change the final `rollback;` to `commit;`.
-- The result is one table. Every row should say PASS.
--
-- People (all fake, all rolled back):
--   s1, s2  a linked couple (students);  s3 a student on their own
--   t1      teacher of the draft course D;  t2 teacher of another course
--   a1      admin;  sa1 super admin
-- Courses: A (published, with an intro video and a lesson video), D (draft,
-- with an intro video), B (published, taught by t2).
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
begin
  foreach v_name in array array['s1', 's2', 's3', 't1', 't2', 'a1', 'sa1'] loop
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
    (current_setting('t.a1')::uuid, 'admin'),
    (current_setting('t.sa1')::uuid, 'super_admin');

  insert into public.couples (id) values (gen_random_uuid()) returning id into v_couple;
  update public.profiles set couple_id = v_couple
    where id in (current_setting('t.s1')::uuid, current_setting('t.s2')::uuid);

  insert into public.course_types (slug, title_am, title_en, published)
    values ('verify8-' || v_run, 'ሙከራ', 'Verify', true) returning id into v_type;
  insert into public.instructors (name_am, name_en) values ('መምህር', 'Teacher') returning id into v_ins;

  insert into public.courses (type_id, instructor_id, slug, title_am, title_en, published)
    values (v_type, v_ins, 'verify8a-' || v_run, 'ሀ', 'A', true) returning id into v_course;
  perform set_config('t.courseA', v_course::text, true);
  insert into public.phases (course_id, title_am, title_en) values (v_course, 'ክፍል', 'Phase') returning id into v_ph;
  insert into public.lessons (phase_id, title_am, title_en, published) values (v_ph, 'ት', 'L', true) returning id into v_lesson;
  perform set_config('t.lesson', v_lesson::text, true);
  insert into public.lesson_content (lesson_id, video_id) values (v_lesson, 'LESSONVID01');
  insert into public.course_intro_videos (course_id, video_am, video_en) values (v_course, 'INTROAM0001', 'INTROEN0001');
  insert into public.course_access (user_id, course_id, status) values
    (current_setting('t.s1')::uuid, v_course, 'approved'),
    (current_setting('t.s2')::uuid, v_course, 'approved');

  insert into public.courses (type_id, instructor_id, slug, title_am, title_en, published)
    values (v_type, v_ins, 'verify8d-' || v_run, 'ደ', 'D', false) returning id into v_course;
  perform set_config('t.courseD', v_course::text, true);
  insert into public.course_intro_videos (course_id, video_am) values (v_course, 'DRAFTAM0001');
  insert into public.course_teachers (course_id, user_id) values (v_course, current_setting('t.t1')::uuid);

  insert into public.courses (type_id, instructor_id, slug, title_am, title_en, published)
    values (v_type, v_ins, 'verify8b-' || v_run, 'በ', 'B', true) returning id into v_course;
  insert into public.course_teachers (course_id, user_id) values (v_course, current_setting('t.t2')::uuid);

  perform pg_temp.check('setup: courses, lesson video and intro videos created', true, 'run ' || v_run);
exception when others then
  perform pg_temp.check('setup: courses, lesson video and intro videos created', false, sqlerrm);
end $$;

-- ============================================================================
-- Structure and grants
-- ============================================================================
do $$
declare
  v_bad text;
begin
  perform pg_temp.check('structure: row level security is on for both tables',
    (select bool_and(relrowsecurity) from pg_class
      where oid in ('public.course_intro_videos'::regclass, 'public.site_settings'::regclass)), null);
  perform pg_temp.check('structure: site_settings has exactly one row',
    (select count(*) from public.site_settings) = 1, null);

  select string_agg(table_name || '.' || column_name, ', ') into v_bad
  from information_schema.columns
  where table_schema = 'public'
    and table_name in ('course_types', 'instructors', 'courses', 'phases', 'lessons')
    and (column_name like '%video%' or column_name like '%notes%');
  perform pg_temp.check('structure: still no video columns in the outline tables', v_bad is null, coalesce(v_bad, 'ok'));

  perform pg_temp.check('grants: visitors can only read',
    not has_table_privilege('anon', 'public.course_intro_videos', 'INSERT')
      and not has_table_privilege('anon', 'public.course_intro_videos', 'UPDATE')
      and not has_table_privilege('anon', 'public.site_settings', 'UPDATE'), null);
  perform pg_temp.check('grants: nobody can add or remove the settings row',
    not has_table_privilege('authenticated', 'public.site_settings', 'INSERT')
      and not has_table_privilege('authenticated', 'public.site_settings', 'DELETE'), null);
end $$;

-- ============================================================================
-- Who sees which intro video
-- ============================================================================
do $$
declare
  v_seen text;
  v_settings int;
begin
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  select coalesce(string_agg(case when v.course_id = current_setting('t.courseA')::uuid then 'A' else 'D' end, ',' order by v.course_id = current_setting('t.courseD')::uuid), '')
      into v_seen from public.course_intro_videos v
      where v.course_id in (current_setting('t.courseA')::uuid, current_setting('t.courseD')::uuid);
  select count(*) into v_settings from public.site_settings;
  reset role;
  perform pg_temp.check('visitor: sees the published course''s video, not the draft''s', v_seen = 'A', v_seen);
  perform pg_temp.check('visitor: reads the landing page video setting', v_settings = 1, v_settings::text);
exception when others then
  reset role;
  perform pg_temp.check('visitor: sees the published course''s video, not the draft''s', false, sqlerrm);
end $$;

do $$
declare
  v_name text;
  v_seen text;
begin
  foreach v_name in array array['s1', 's2', 's3', 't2'] loop
    perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.' || v_name)), true);
    set local role authenticated;
    select coalesce(string_agg(case when v.course_id = current_setting('t.courseA')::uuid then 'A' else 'D' end, ',' order by v.course_id = current_setting('t.courseD')::uuid), '')
      into v_seen from public.course_intro_videos v
      where v.course_id in (current_setting('t.courseA')::uuid, current_setting('t.courseD')::uuid);
    reset role;
    perform pg_temp.check(
      case v_name
        when 's1' then 'student: sees A only (forged super_admin metadata ignored)'
        when 's2' then 'partner: sees A only'
        when 's3' then 'unrelated student: sees A only'
        else 'teacher of another course: sees A only, not the draft D'
      end,
      v_seen = 'A', v_seen);
  end loop;

  foreach v_name in array array['t1', 'a1', 'sa1'] loop
    perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.' || v_name)), true);
    set local role authenticated;
    select coalesce(string_agg(case when v.course_id = current_setting('t.courseA')::uuid then 'A' else 'D' end, ',' order by v.course_id = current_setting('t.courseD')::uuid), '')
      into v_seen from public.course_intro_videos v
      where v.course_id in (current_setting('t.courseA')::uuid, current_setting('t.courseD')::uuid);
    reset role;
    perform pg_temp.check(
      case v_name
        when 't1' then 'teacher of the draft course: sees A and D'
        when 'a1' then 'admin: sees A and D'
        else 'super admin: sees A and D'
      end,
      v_seen = 'A,D', v_seen);
  end loop;
end $$;

-- ============================================================================
-- Who can change them
-- ============================================================================
do $$
declare
  v_name text;
  v_rows int;
  v_total int;
begin
  foreach v_name in array array['s1', 't1'] loop
    v_total := 0;
    perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.' || v_name)), true);
    set local role authenticated;
    update public.course_intro_videos set video_am = 'HACKEDVID01' where course_id = current_setting('t.courseA')::uuid;
    get diagnostics v_rows = row_count; v_total := v_total + v_rows;
    update public.course_intro_videos set video_am = 'HACKEDVID01' where course_id = current_setting('t.courseD')::uuid;
    get diagnostics v_rows = row_count; v_total := v_total + v_rows;
    delete from public.course_intro_videos where course_id = current_setting('t.courseA')::uuid;
    get diagnostics v_rows = row_count; v_total := v_total + v_rows;
    update public.site_settings set intro_video_am = 'HACKEDVID01';
    get diagnostics v_rows = row_count; v_total := v_total + v_rows;
    reset role;
    perform pg_temp.check(
      case v_name when 's1' then 'student: cannot change or remove any intro video'
        else 'teacher: cannot change the intro video, even of their own course' end,
      v_total = 0, v_total || ' rows changed');
  end loop;
exception when others then
  reset role;
  perform pg_temp.check('student and teacher: cannot change intro videos', false, sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.s1')), true);
  set local role authenticated;
  insert into public.course_intro_videos (course_id, video_am)
    select id, 'HACKEDVID01' from public.courses
    where id not in (select course_id from public.course_intro_videos) limit 1;
  reset role;
  perform pg_temp.check('student: cannot add an intro video', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('student: cannot add an intro video', sqlerrm like '%row-level security%', sqlerrm);
end $$;

do $$
declare
  v_rows int;
  v_after text;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  update public.course_intro_videos set video_en = 'INTROEN0002' where course_id = current_setting('t.courseA')::uuid;
  delete from public.course_intro_videos where course_id = current_setting('t.courseD')::uuid;
  insert into public.course_intro_videos (course_id, video_am, video_en)
    values (current_setting('t.courseD')::uuid, 'DRAFTAM0002', null);
  update public.site_settings set intro_video_am = 'ADMINVID001';
  get diagnostics v_rows = row_count;
  reset role;
  select string_agg(coalesce(video_am, '-') || '/' || coalesce(video_en, '-'), ' ' order by video_am) into v_after
    from public.course_intro_videos
    where course_id in (current_setting('t.courseA')::uuid, current_setting('t.courseD')::uuid);
  perform pg_temp.check('admin: can set, change and remove course intro videos',
    v_after = 'DRAFTAM0002/- INTROAM0001/INTROEN0002', v_after);
  perform pg_temp.check('admin: cannot change the landing page video', v_rows = 0, v_rows || ' rows changed');
exception when others then
  reset role;
  perform pg_temp.check('admin: can set, change and remove course intro videos', false, sqlerrm);
end $$;

do $$
declare
  v_rows int;
  v_now text;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.sa1')), true);
  set local role authenticated;
  update public.site_settings set intro_video_am = 'SITEAM00001', intro_video_en = 'SITEEN00001';
  get diagnostics v_rows = row_count;
  reset role;
  select intro_video_am || '/' || intro_video_en into v_now from public.site_settings;
  perform pg_temp.check('super admin: can change the landing page video',
    v_rows = 1 and v_now = 'SITEAM00001/SITEEN00001', v_now);
exception when others then
  reset role;
  perform pg_temp.check('super admin: can change the landing page video', false, sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.sa1')), true);
  set local role authenticated;
  insert into public.site_settings (id) values (true);
  reset role;
  perform pg_temp.check('super admin: cannot add a second settings row', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('super admin: cannot add a second settings row', sqlerrm like '%permission denied%', sqlerrm);
end $$;

-- ============================================================================
-- Rules: format, and public videos never double as lesson videos
-- ============================================================================
do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  update public.course_intro_videos set video_am = 'https://youtu.be/x' where course_id = current_setting('t.courseA')::uuid;
  reset role;
  perform pg_temp.check('rules: an intro video must be an 11-character YouTube ID', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('rules: an intro video must be an 11-character YouTube ID',
    sqlerrm like '%course_intro_videos_format%', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  set local role authenticated;
  update public.course_intro_videos set video_en = 'LESSONVID01' where course_id = current_setting('t.courseA')::uuid;
  reset role;
  perform pg_temp.check('rules: a lesson video cannot be a course intro video', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('rules: a lesson video cannot be a course intro video', sqlerrm = 'video_is_lesson', sqlerrm);
end $$;

do $$
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.sa1')), true);
  set local role authenticated;
  update public.site_settings set intro_video_en = 'LESSONVID01';
  reset role;
  perform pg_temp.check('rules: a lesson video cannot be the landing page video', false, 'allowed');
exception when others then
  reset role;
  perform pg_temp.check('rules: a lesson video cannot be the landing page video', sqlerrm = 'video_is_lesson', sqlerrm);
end $$;

do $$
declare
  v_video text;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(current_setting('t.a1')), true);
  foreach v_video in array array['INTROAM0001', 'SITEEN00001'] loop
    begin
      set local role authenticated;
      update public.lesson_content set video_id = v_video where lesson_id = current_setting('t.lesson')::uuid;
      reset role;
      perform pg_temp.check('rules: a lesson cannot use a public intro video (' || v_video || ')', false, 'allowed');
    exception when others then
      reset role;
      perform pg_temp.check('rules: a lesson cannot use a public intro video (' || v_video || ')',
        sqlerrm = 'video_is_intro', sqlerrm);
    end;
  end loop;
end $$;

-- ============================================================================
-- Audit log
-- ============================================================================
do $$
declare
  v_course int;
  v_site int;
begin
  select count(*) into v_course from public.audit_log
    where action like 'course_intro_videos.%' and actor_id = current_setting('t.a1')::uuid;
  select count(*) into v_site from public.audit_log
    where action = 'site_settings.update' and actor_id = current_setting('t.sa1')::uuid;
  perform pg_temp.check('audit: the admin''s three course video changes are logged', v_course = 3, v_course::text);
  perform pg_temp.check('audit: the super admin''s landing video change is logged', v_site = 1, v_site::text);
end $$;

-- ============================================================================
-- Result
-- ============================================================================
reset role;

select id, test, result, detail
from verify_results
order by id;

rollback;
