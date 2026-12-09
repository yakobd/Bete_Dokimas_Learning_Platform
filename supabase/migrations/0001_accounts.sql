-- 0001_accounts.sql
-- Accounts, roles and couples (Phase 1).
--
-- Run in the Supabase SQL editor. Safe to run more than once.
-- Then run supabase/tests/verify_0001_accounts.sql and check every row says PASS.
--
-- What this creates:
--   couples      a pair of learners, linked with a single-use invite code
--   profiles     one row per account: name, phone, language, couple
--   user_roles   staff roles (teacher, admin, super_admin); students have no row
--   audit_log    who did what (role changes, couple links)
--
-- Rules enforced here, not in the app:
--   - Roles come only from user_roles, never from user_metadata.
--   - Nobody writes user_roles directly. Only set_role() can, only a super admin
--     can call it, and never for their own account. Every change is logged.
--   - A couple has at most two members (checked under a row lock).
--   - Invite codes stop working as soon as the second person joins.
--   - A partner code typed at sign-up is applied only once the email is
--     confirmed, so an unconfirmed sign-up cannot use up someone's code.
--   - People see their own profile and their partner's. Admins see all.
--   - People can change only their name, phone and language. couple_id and
--     email are changed only by the functions and triggers below.

-- ============================================================================
-- Tables
-- ============================================================================

create table if not exists public.couples (
  id uuid primary key default gen_random_uuid(),
  invite_code text unique,
  wedding_date date,
  -- Reserved for linking to the couples platform later (not used yet).
  clients_ref text,
  created_at timestamptz not null default now(),
  constraint couples_invite_code_format
    check (invite_code is null or invite_code ~ '^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$')
);

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text not null default '',
  phone text not null default '',
  preferred_locale text not null default 'am',
  couple_id uuid references public.couples (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_preferred_locale_check check (preferred_locale in ('am', 'en')),
  constraint profiles_full_name_length check (char_length(full_name) <= 120),
  constraint profiles_phone_length check (char_length(phone) <= 32)
);

create index if not exists profiles_couple_id_idx on public.profiles (couple_id);

create table if not exists public.user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null,
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (user_id, role),
  constraint user_roles_role_check check (role in ('teacher', 'admin', 'super_admin'))
);

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_log_created_at_idx on public.audit_log (created_at desc);

alter table public.couples enable row level security;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.audit_log enable row level security;

-- ============================================================================
-- Table privileges
-- RLS decides which rows; these grants decide which columns and actions.
-- Anon gets nothing. Writes not granted here happen only inside the
-- SECURITY DEFINER functions below.
-- ============================================================================

revoke all on public.couples, public.profiles, public.user_roles, public.audit_log from anon, authenticated;

grant select on public.couples, public.profiles, public.user_roles, public.audit_log to authenticated;
grant update (full_name, phone, preferred_locale) on public.profiles to authenticated;
grant update (wedding_date) on public.couples to authenticated;

-- ============================================================================
-- Role and couple helpers (used by policies and the app)
-- ============================================================================

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles r
    where r.user_id = (select auth.uid()) and r.role = 'super_admin'
  );
$$;

-- Admins and super admins.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles r
    where r.user_id = (select auth.uid()) and r.role in ('admin', 'super_admin')
  );
$$;

-- The current user's couple, or null.
create or replace function public.my_couple_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.couple_id from public.profiles p where p.id = (select auth.uid());
$$;

-- The current user's partner, or null.
create or replace function public.partner_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select other.id
  from public.profiles me
  join public.profiles other
    on other.couple_id = me.couple_id and other.id <> me.id
  where me.id = (select auth.uid()) and me.couple_id is not null
  limit 1;
$$;

-- ============================================================================
-- Policies
-- ============================================================================

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or id = (select public.partner_id())
    or (select public.is_admin())
  );

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists couples_select on public.couples;
create policy couples_select on public.couples
  for select to authenticated
  using (
    id = (select public.my_couple_id())
    or (select public.is_admin())
  );

drop policy if exists couples_update_member on public.couples;
create policy couples_update_member on public.couples
  for update to authenticated
  using (id = (select public.my_couple_id()))
  with check (id = (select public.my_couple_id()));

drop policy if exists user_roles_select on public.user_roles;
create policy user_roles_select on public.user_roles
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.is_admin())
  );

drop policy if exists audit_log_select on public.audit_log;
create policy audit_log_select on public.audit_log
  for select to authenticated
  using ((select public.is_super_admin()));

-- ============================================================================
-- Internal helpers (not callable by app users)
-- ============================================================================

create or replace function public.write_audit(
  p_actor uuid,
  p_action text,
  p_target_type text,
  p_target_id text,
  p_details jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (p_actor, p_action, p_target_type, p_target_id, coalesce(p_details, '{}'::jsonb));
$$;

-- 8 characters from a 32-character alphabet without I, O, 0 and 1
-- (about 10^12 codes), shown as XXXX-XXXX. Random bytes come from
-- gen_random_uuid() (a secure generator, built in), skipping the UUID's
-- fixed version and variant bytes.
create or replace function public.generate_invite_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea := uuid_send(gen_random_uuid());
  v_positions constant int[] := array[0, 1, 2, 3, 4, 5, 10, 11];
  v_code text := '';
  i int;
begin
  for i in 1..8 loop
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, v_positions[i]) % 32) + 1, 1);
    if i = 4 then
      v_code := v_code || '-';
    end if;
  end loop;
  return v_code;
end;
$$;

-- Accepts "abcd efgh", "ABCD-EFGH", "abcdefgh" and returns "ABCD-EFGH", or null.
create or replace function public.normalize_invite_code(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when length(c) = 8 then substr(c, 1, 4) || '-' || substr(c, 5, 4)
    else null
  end
  from (select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) as c) s;
$$;

-- Links p_user to the couple that owns p_code. Raises on any problem:
--   invalid_code    no such code, or the code was already used
--   own_code        the code belongs to p_user's own couple
--   already_linked  p_user already has a partner
--   couple_full     (from the trigger) the couple already has two members
create or replace function public.link_partner(p_user uuid, p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text := public.normalize_invite_code(p_code);
  v_target uuid;
  v_target_members int;
  v_own uuid;
  v_own_members int;
  v_own_wedding date;
begin
  if p_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if v_code is null then
    raise exception 'invalid_code';
  end if;

  select c.id into v_target from public.couples c where c.invite_code = v_code for update;
  if v_target is null then
    raise exception 'invalid_code';
  end if;

  select p.couple_id into v_own from public.profiles p where p.id = p_user for update;
  if not found then
    raise exception 'profile_missing';
  end if;
  if v_own is not distinct from v_target then
    raise exception 'own_code';
  end if;

  if v_own is not null then
    select count(*) into v_own_members from public.profiles p where p.couple_id = v_own;
    if v_own_members >= 2 then
      raise exception 'already_linked';
    end if;
    select c.wedding_date into v_own_wedding from public.couples c where c.id = v_own;
  end if;

  select count(*) into v_target_members
  from public.profiles p
  where p.couple_id = v_target and p.id <> p_user;
  if v_target_members <> 1 then
    -- 0: nobody left to link with. 2 or more: full (the code should be gone).
    raise exception 'invalid_code';
  end if;

  update public.profiles set couple_id = v_target where id = p_user;
  update public.couples
    set invite_code = null,
        wedding_date = coalesce(wedding_date, v_own_wedding)
    where id = v_target;

  -- p_user's own one-person couple (from an unused code of theirs) is no longer needed.
  if v_own is not null then
    delete from public.couples c
    where c.id = v_own
      and not exists (select 1 from public.profiles p where p.couple_id = v_own);
  end if;

  perform public.write_audit(p_user, 'couple.linked', 'couple', v_target::text, '{}'::jsonb);
  return v_target;
end;
$$;

-- A couple never has more than two members, however couple_id is changed.
create or replace function public.enforce_couple_size()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  if new.couple_id is not null
     and (tg_op = 'INSERT' or new.couple_id is distinct from old.couple_id) then
    -- Lock the couple so two people joining at once are counted one after the other.
    perform 1 from public.couples c where c.id = new.couple_id for update;
    select count(*) into v_count
    from public.profiles p
    where p.couple_id = new.couple_id and p.id <> new.id;
    if v_count >= 2 then
      raise exception 'couple_full';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_enforce_couple_size on public.profiles;
create trigger profiles_enforce_couple_size
  before insert or update of couple_id on public.profiles
  for each row execute function public.enforce_couple_size();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Applies the partner code typed on the register form. Never blocks the
-- sign-up or the confirmation: a bad code is logged and the person can link
-- later from their dashboard.
create or replace function public.apply_signup_partner_code(p_user uuid, p_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_code is null or btrim(p_code) = '' then
    return;
  end if;
  begin
    perform public.link_partner(p_user, p_code);
  exception when others then
    perform public.write_audit(p_user, 'couple.signup_code_failed', 'user', p_user::text,
      jsonb_build_object('reason', sqlerrm));
  end;
end;
$$;

-- ============================================================================
-- Sign-up and confirmation triggers on auth.users
-- The register form sends full_name, phone, locale and partner_code as
-- user metadata. They are copied once into profiles; roles are never read
-- from metadata.
-- ============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_locale text := v_meta ->> 'locale';
begin
  insert into public.profiles (id, email, full_name, phone, preferred_locale)
  values (
    new.id,
    new.email,
    left(btrim(coalesce(v_meta ->> 'full_name', '')), 120),
    left(btrim(coalesce(v_meta ->> 'phone', '')), 32),
    case when v_locale in ('am', 'en') then v_locale else 'am' end
  )
  on conflict (id) do nothing;

  -- Accounts created already confirmed (for example by an admin) link now.
  if new.email_confirmed_at is not null then
    perform public.apply_signup_partner_code(new.id, v_meta ->> 'partner_code');
  end if;
  return new;
end;
$$;

create or replace function public.handle_user_updated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then
    perform public.apply_signup_partner_code(
      new.id, coalesce(new.raw_user_meta_data, '{}'::jsonb) ->> 'partner_code');
  end if;
  if new.email is distinct from old.email then
    update public.profiles set email = new.email where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
  after update of email_confirmed_at, email on auth.users
  for each row execute function public.handle_user_updated();

-- ============================================================================
-- RPCs for the app
-- ============================================================================

-- Returns the current user's invite code, creating the couple and the code if
-- needed. Raises couple_full if they already have a partner.
create or replace function public.create_invite_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_couple uuid;
  v_members int;
  v_code text;
  v_attempt int := 0;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select p.couple_id into v_couple from public.profiles p where p.id = v_uid for update;
  if not found then
    raise exception 'profile_missing';
  end if;

  if v_couple is null then
    insert into public.couples default values returning id into v_couple;
    update public.profiles set couple_id = v_couple where id = v_uid;
  else
    select c.invite_code into v_code from public.couples c where c.id = v_couple for update;
    select count(*) into v_members from public.profiles p where p.couple_id = v_couple;
    if v_members >= 2 then
      raise exception 'couple_full';
    end if;
    if v_code is not null then
      return v_code;
    end if;
  end if;

  loop
    v_attempt := v_attempt + 1;
    v_code := public.generate_invite_code();
    begin
      update public.couples set invite_code = v_code where id = v_couple;
      return v_code;
    exception when unique_violation then
      if v_attempt >= 5 then
        raise;
      end if;
    end;
  end loop;
end;
$$;

-- Joins the couple that owns p_code. See link_partner() for the errors.
create or replace function public.join_couple(p_code text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  return public.link_partner((select auth.uid()), p_code);
end;
$$;

-- Grants (p_grant = true) or removes a staff role. Super admins only, never
-- for their own account. Every change is logged.
create or replace function public.set_role(p_user uuid, p_role text, p_grant boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_changed int;
begin
  if v_uid is null or not public.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_user is null or p_user is not distinct from v_uid then
    raise exception 'cannot_change_own_role' using errcode = '42501';
  end if;
  if p_role is null or p_role not in ('teacher', 'admin', 'super_admin') then
    raise exception 'invalid_role';
  end if;
  if p_grant is null then
    raise exception 'invalid_grant';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user) then
    raise exception 'user_not_found';
  end if;

  if p_grant then
    insert into public.user_roles (user_id, role, granted_by)
    values (p_user, p_role, v_uid)
    on conflict (user_id, role) do nothing;
  else
    delete from public.user_roles where user_id = p_user and role = p_role;
  end if;
  get diagnostics v_changed = row_count;

  if v_changed > 0 then
    perform public.write_audit(
      v_uid,
      case when p_grant then 'role.granted' else 'role.revoked' end,
      'user',
      p_user::text,
      jsonb_build_object('role', p_role));
  end if;
end;
$$;

-- ============================================================================
-- Function privileges
-- By default anyone may execute a new function, so start from nothing.
-- ============================================================================

revoke all on function
  public.is_super_admin(),
  public.is_admin(),
  public.my_couple_id(),
  public.partner_id(),
  public.write_audit(uuid, text, text, text, jsonb),
  public.generate_invite_code(),
  public.normalize_invite_code(text),
  public.link_partner(uuid, text),
  public.enforce_couple_size(),
  public.set_updated_at(),
  public.apply_signup_partner_code(uuid, text),
  public.handle_new_user(),
  public.handle_user_updated(),
  public.create_invite_code(),
  public.join_couple(text),
  public.set_role(uuid, text, boolean)
from public, anon, authenticated;

grant execute on function
  public.is_super_admin(),
  public.is_admin(),
  public.my_couple_id(),
  public.partner_id(),
  public.create_invite_code(),
  public.join_couple(text),
  public.set_role(uuid, text, boolean)
to authenticated;
