-- 0004_access.sql
-- Course access: requests, approvals, rejections and revocations (Phase 3,
-- decision 19).
--
-- Run in the Supabase SQL editor after 0003. Safe to run more than once.
-- Then run supabase/tests/verify_0004_access.sql and check every row says PASS.
--
-- Rules enforced here:
--   - One row per person per course. Students never write it directly:
--     request_course() creates "pending" rows, decide_access() (admins only)
--     changes the status.
--   - A request covers the couple: the partner gets a pending row too, also
--     when two people link after one of them requested.
--   - Allowed changes: pending -> approved or rejected; approved -> revoked;
--     rejected or revoked -> approved (re-approve). No re-requests by students.
--   - has_access() is now true for staff and for approved students, so
--     revoking closes the lessons at once. There is no expiry.
--   - Every request and decision writes an audit_log row.

-- ============================================================================
-- Table
-- ============================================================================

create table if not exists public.course_access (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  status text not null default 'pending',
  -- Who asked: the person, their partner, or null when made at sign-up or by linking.
  requested_by uuid references auth.users (id) on delete set null,
  requested_at timestamptz not null default now(),
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  note text,
  constraint course_access_status_check check (status in ('pending', 'approved', 'rejected', 'revoked')),
  constraint course_access_one_per_course unique (user_id, course_id)
);

create index if not exists course_access_course_status_idx on public.course_access (course_id, status);
create index if not exists course_access_status_idx on public.course_access (status, requested_at);

alter table public.course_access enable row level security;

revoke all on public.course_access from anon, authenticated;
grant select on public.course_access to authenticated;

-- ============================================================================
-- Access helper: the real has_access()
-- ============================================================================

create or replace function public.has_access(p_course uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin()
    or public.teaches(p_course)
    or exists (
      select 1 from public.course_access a
      where a.course_id = p_course
        and a.user_id = (select auth.uid())
        and a.status = 'approved'
    );
$$;

-- ============================================================================
-- Policies: read own and partner's rows; staff read what they look after.
-- No insert, update or delete policies: the functions below do the writing.
-- ============================================================================

drop policy if exists course_access_select on public.course_access;
create policy course_access_select on public.course_access
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or user_id = (select public.partner_id())
    or (select public.is_admin())
    or public.teaches(course_id)
  );

-- ============================================================================
-- Internal: create one pending request (never for staff, never twice)
-- ============================================================================

create or replace function public.create_access_request(p_user uuid, p_course uuid, p_by uuid, p_source text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_user is null or p_course is null then
    return false;
  end if;
  -- Staff can already open every course they need.
  if exists (select 1 from public.user_roles r where r.user_id = p_user) then
    return false;
  end if;

  insert into public.course_access (user_id, course_id, status, requested_by)
  values (p_user, p_course, 'pending', p_by)
  on conflict (user_id, course_id) do nothing
  returning id into v_id;

  if v_id is null then
    return false;
  end if;
  perform public.write_audit(p_by, 'access.requested', 'course_access', v_id::text,
    jsonb_build_object('user_id', p_user, 'course_id', p_course, 'source', p_source));
  return true;
end;
$$;

-- ============================================================================
-- RPC: a student requests a course (for themselves and their partner)
-- Returns the caller's status for that course.
-- ============================================================================

create or replace function public.request_course(p_course uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_partner uuid;
  v_status text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if exists (select 1 from public.user_roles r where r.user_id = v_uid) then
    raise exception 'staff_has_access';
  end if;
  if not exists (select 1 from public.courses c where c.id = p_course and c.published) then
    raise exception 'course_not_found';
  end if;

  perform public.create_access_request(v_uid, p_course, v_uid, 'request');

  select p.id into v_partner
  from public.profiles me
  join public.profiles p on p.couple_id = me.couple_id and p.id <> me.id
  where me.id = v_uid and me.couple_id is not null;
  if v_partner is not null then
    perform public.create_access_request(v_partner, p_course, v_uid, 'partner_request');
  end if;

  select a.status into v_status from public.course_access a where a.user_id = v_uid and a.course_id = p_course;
  return v_status;
end;
$$;

-- ============================================================================
-- RPC: an admin decides one or more requests at once ("approve both")
-- Returns how many rows changed. All or nothing.
-- ============================================================================

create or replace function public.decide_access(p_ids uuid[], p_status text, p_note text default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_row public.course_access%rowtype;
  v_count integer := 0;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('approved', 'rejected', 'revoked') then
    raise exception 'invalid_status';
  end if;
  if p_ids is null or cardinality(p_ids) = 0 then
    raise exception 'nothing_selected';
  end if;

  for v_row in
    select * from public.course_access a where a.id = any (p_ids) order by a.id for update
  loop
    if not (
      (v_row.status = 'pending' and p_status in ('approved', 'rejected'))
      or (v_row.status = 'approved' and p_status = 'revoked')
      or (v_row.status in ('rejected', 'revoked') and p_status = 'approved')
    ) then
      raise exception 'invalid_transition';
    end if;

    update public.course_access
      set status = p_status,
          decided_by = v_uid,
          decided_at = now(),
          note = nullif(btrim(coalesce(p_note, '')), '')
      where id = v_row.id;

    perform public.write_audit(v_uid, 'access.' || p_status, 'course_access', v_row.id::text,
      jsonb_build_object('user_id', v_row.user_id, 'course_id', v_row.course_id, 'from', v_row.status));
    v_count := v_count + 1;
  end loop;

  if v_count <> cardinality(p_ids) then
    raise exception 'request_not_found';
  end if;
  return v_count;
end;
$$;

-- ============================================================================
-- Trigger: when two people link, the open requests of one are made for the other
-- ============================================================================

create or replace function public.share_access_with_partner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_partner uuid;
  v_row record;
begin
  if new.couple_id is null or new.couple_id is not distinct from old.couple_id then
    return null;
  end if;
  select p.id into v_partner from public.profiles p where p.couple_id = new.couple_id and p.id <> new.id;
  if v_partner is null then
    return null;
  end if;

  -- Both directions: whoever has a pending or approved row, the other gets a pending one.
  for v_row in
    select a.user_id as owner, a.course_id
    from public.course_access a
    where a.user_id in (new.id, v_partner) and a.status in ('pending', 'approved')
  loop
    perform public.create_access_request(
      case when v_row.owner = new.id then v_partner else new.id end,
      v_row.course_id, null, 'partner_linked');
  end loop;
  return null;
end;
$$;

drop trigger if exists profiles_share_access on public.profiles;
create trigger profiles_share_access
  after update of couple_id on public.profiles
  for each row execute function public.share_access_with_partner();

-- ============================================================================
-- Trigger: the course chosen on the register form, once the email is confirmed
-- (metadata "course_request" = the course id). Never blocks sign-up.
-- ============================================================================

create or replace function public.apply_signup_course_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_course uuid;
  v_partner uuid;
begin
  if new.email_confirmed_at is null then
    return null;
  end if;
  if tg_op = 'UPDATE' and old.email_confirmed_at is not null then
    return null;
  end if;

  v_course := public.try_uuid(coalesce(new.raw_user_meta_data, '{}'::jsonb) ->> 'course_request');
  if v_course is null then
    return null;
  end if;

  begin
    if exists (select 1 from public.courses c where c.id = v_course and c.published) then
      perform public.create_access_request(new.id, v_course, new.id, 'signup');
      -- If the partner code already linked them, the partner is asked too.
      select p.id into v_partner
      from public.profiles me
      join public.profiles p on p.couple_id = me.couple_id and p.id <> me.id
      where me.id = new.id and me.couple_id is not null;
      if v_partner is not null then
        perform public.create_access_request(v_partner, v_course, new.id, 'partner_request');
      end if;
    end if;
  exception when others then
    perform public.write_audit(new.id, 'access.signup_request_failed', 'user', new.id::text,
      jsonb_build_object('reason', sqlerrm));
  end;
  return null;
end;
$$;

drop trigger if exists on_auth_user_course_request on auth.users;
create trigger on_auth_user_course_request
  after insert or update of email_confirmed_at on auth.users
  for each row execute function public.apply_signup_course_request();

-- ============================================================================
-- Function privileges
-- ============================================================================

revoke all on function
  public.has_access(uuid),
  public.create_access_request(uuid, uuid, uuid, text),
  public.request_course(uuid),
  public.decide_access(uuid[], text, text),
  public.share_access_with_partner(),
  public.apply_signup_course_request()
from public, anon, authenticated;

grant execute on function
  public.has_access(uuid),
  public.request_course(uuid),
  public.decide_access(uuid[], text, text)
to authenticated;
