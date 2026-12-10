-- 0006_teaching.sql
-- Phase 5: teaching and oversight (decision 21).
--
--   review_submission()   a course teacher or an admin accepts an assignment
--                         or asks for a revision, with feedback
--   reply_question()      a course teacher or an admin replies to a question
--   course_people()       names (never email or phone) of the students of a
--                         course, for its teachers and admins
--   deactivate_staff()    the super admin removes all of someone's roles and
--                         course assignments in one step
--   admin_overview()      the counts on the admin overview
--
-- The reviewer's and replier's names are stored with the review or reply,
-- because students cannot read staff profiles. Reviews, replies and
-- deactivations are written to the audit log.
--
-- Safe to re-run.

alter table public.assignment_submissions add column if not exists reviewer_name text;

-- ============================================================================
-- Internal: a person's display name (full name, else email)
-- ============================================================================

create or replace function public.display_name(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(nullif(btrim(p.full_name), ''), p.email, '')
  from public.profiles p
  where p.id = p_user;
$$;

-- ============================================================================
-- RPC: review an assignment
-- ============================================================================

-- Only a submission waiting for review can be reviewed. "needs_revision"
-- needs feedback, so the student knows what to change.
create or replace function public.review_submission(p_id uuid, p_status text, p_feedback text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_row public.assignment_submissions%rowtype;
  v_feedback text := nullif(btrim(coalesce(p_feedback, '')), '');
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('accepted', 'needs_revision') then
    raise exception 'invalid_status';
  end if;

  select * into v_row from public.assignment_submissions where id = p_id for update;
  if not found then
    raise exception 'submission_not_found';
  end if;
  if not (public.is_admin() or public.teaches(v_row.course_id)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_row.status <> 'submitted' then
    raise exception 'already_reviewed';
  end if;
  if p_status = 'needs_revision' and v_feedback is null then
    raise exception 'feedback_required';
  end if;
  if char_length(coalesce(v_feedback, '')) > 4000 then
    raise exception 'feedback_too_long';
  end if;

  update public.assignment_submissions
    set status = p_status,
        feedback = v_feedback,
        reviewed_by = v_uid,
        reviewer_name = public.display_name(v_uid),
        reviewed_at = now(),
        updated_at = now()
    where id = p_id;

  perform public.write_audit(v_uid, 'submission.reviewed', 'assignment_submission', p_id::text,
    jsonb_build_object('status', p_status, 'user_id', v_row.user_id, 'lesson_id', v_row.lesson_id, 'course_id', v_row.course_id));

  return jsonb_build_object('user_id', v_row.user_id, 'lesson_id', v_row.lesson_id, 'course_id', v_row.course_id, 'status', p_status);
end;
$$;

-- ============================================================================
-- RPC: reply to a question
-- ============================================================================

create or replace function public.reply_question(p_question uuid, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_question public.lesson_questions%rowtype;
  v_body text := btrim(coalesce(p_body, ''));
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  select * into v_question from public.lesson_questions where id = p_question;
  if not found then
    raise exception 'question_not_found';
  end if;
  if not (public.is_admin() or public.teaches(v_question.course_id)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_body = '' then
    raise exception 'empty_reply';
  end if;
  if char_length(v_body) > 4000 then
    raise exception 'reply_too_long';
  end if;

  insert into public.question_replies (question_id, user_id, author_name, body)
  values (p_question, v_uid, public.display_name(v_uid), v_body)
  returning id into v_id;

  perform public.write_audit(v_uid, 'question.replied', 'lesson_question', p_question::text,
    jsonb_build_object('user_id', v_question.user_id, 'lesson_id', v_question.lesson_id, 'course_id', v_question.course_id));

  return jsonb_build_object('id', v_id, 'user_id', v_question.user_id, 'lesson_id', v_question.lesson_id, 'course_id', v_question.course_id);
end;
$$;

-- ============================================================================
-- RPC: the students of a course (names only)
-- ============================================================================

-- Everyone who ever requested the course, with their request status, for
-- the course's teachers and admins. Never email or phone (decision 21).
create or replace function public.course_people(p_course uuid)
returns table (user_id uuid, full_name text, couple_id uuid, status text, decided_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not (public.is_admin() or public.teaches(p_course)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select a.user_id, coalesce(p.full_name, ''), p.couple_id, a.status, a.decided_at
    from public.course_access a
    left join public.profiles p on p.id = a.user_id
    where a.course_id = p_course
    order by p.full_name;
end;
$$;

-- ============================================================================
-- RPC: deactivate a staff member
-- ============================================================================

create or replace function public.deactivate_staff(p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_roles text[];
  v_courses integer;
begin
  if v_uid is null or not public.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_user is null or p_user is not distinct from v_uid then
    raise exception 'cannot_change_own_role' using errcode = '42501';
  end if;

  with removed as (
    delete from public.user_roles where user_id = p_user returning role
  )
  select coalesce(array_agg(role order by role), '{}') into v_roles from removed;

  with removed as (
    delete from public.course_teachers where user_id = p_user returning course_id
  )
  select count(*) into v_courses from removed;

  if cardinality(v_roles) = 0 and v_courses = 0 then
    raise exception 'not_staff';
  end if;

  perform public.write_audit(v_uid, 'staff.deactivated', 'user', p_user::text,
    jsonb_build_object('roles', to_jsonb(v_roles), 'courses', v_courses));

  return jsonb_build_object('roles', to_jsonb(v_roles), 'courses', v_courses);
end;
$$;

-- ============================================================================
-- RPC: counts for the admin overview
-- ============================================================================

create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'students', (select count(distinct a.user_id) from public.course_access a where a.status = 'approved'),
    'pending', (select count(*) from public.course_access a where a.status = 'pending'),
    'courses', (select count(*) from public.courses c where c.published),
    'review', (select count(*) from public.assignment_submissions s where s.status = 'submitted'),
    'open_questions', (
      select count(*) from public.lesson_questions q
      where not exists (select 1 from public.question_replies r where r.question_id = q.id)
    )
  );
end;
$$;

-- ============================================================================
-- Function privileges
-- ============================================================================

revoke all on function
  public.display_name(uuid),
  public.review_submission(uuid, text, text),
  public.reply_question(uuid, text),
  public.course_people(uuid),
  public.deactivate_staff(uuid),
  public.admin_overview()
from public, anon, authenticated;

grant execute on function
  public.review_submission(uuid, text, text),
  public.reply_question(uuid, text),
  public.course_people(uuid),
  public.deactivate_staff(uuid),
  public.admin_overview()
to authenticated;
