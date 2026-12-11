-- 0008_intro_videos.sql
-- Public intro videos (decision 23).
--
--   course_intro_videos  one row per course: an Amharic and an English YouTube
--                        video shown at the top of the course preview page.
--                        Visible exactly when the course is visible; only
--                        admins write it.
--   site_settings        one row: the landing page video (Amharic and
--                        English). Everyone reads it; only the super admin
--                        changes it.
--
-- These videos are public on purpose. Lesson videos stay in lesson_content,
-- which only approved students and staff can read. To keep a paid video from
-- leaking by mistake, the database refuses an intro video that is also a
-- lesson video, and a lesson video that is also an intro video.
--
-- Re-runnable: every statement can run again safely.

-- ============================================================================
-- Tables
-- ============================================================================

create table if not exists public.course_intro_videos (
  course_id uuid primary key references public.courses (id) on delete cascade,
  -- 11-character YouTube IDs; the English page falls back to the Amharic one.
  video_am text,
  video_en text,
  updated_at timestamptz not null default now(),
  constraint course_intro_videos_format check (
    (video_am is null or video_am ~ '^[A-Za-z0-9_-]{11}$')
    and (video_en is null or video_en ~ '^[A-Za-z0-9_-]{11}$')
  )
);

create table if not exists public.site_settings (
  -- Always true: the table holds exactly one row.
  id boolean primary key default true,
  intro_video_am text,
  intro_video_en text,
  updated_at timestamptz not null default now(),
  constraint site_settings_single_row check (id),
  constraint site_settings_video_format check (
    (intro_video_am is null or intro_video_am ~ '^[A-Za-z0-9_-]{11}$')
    and (intro_video_en is null or intro_video_en ~ '^[A-Za-z0-9_-]{11}$')
  )
);

insert into public.site_settings (id) values (true) on conflict (id) do nothing;

alter table public.course_intro_videos enable row level security;
alter table public.site_settings enable row level security;

-- ============================================================================
-- Privileges (RLS then decides which rows)
-- ============================================================================

revoke all on public.course_intro_videos, public.site_settings from anon, authenticated;

grant select on public.course_intro_videos, public.site_settings to anon;
grant select, insert, update, delete on public.course_intro_videos to authenticated;
-- No insert or delete: the single row always exists. Only the videos change.
grant select on public.site_settings to authenticated;
grant update (intro_video_am, intro_video_en) on public.site_settings to authenticated;

-- ============================================================================
-- Policies
-- ============================================================================

-- The subquery runs under the courses policies, so an intro video is visible
-- exactly when its course is: published (with a published type) for
-- everyone, drafts for admins and the course's teachers.
drop policy if exists course_intro_videos_select on public.course_intro_videos;
create policy course_intro_videos_select on public.course_intro_videos
  for select to anon, authenticated
  using (exists (select 1 from public.courses c where c.id = course_intro_videos.course_id));

drop policy if exists course_intro_videos_admin_insert on public.course_intro_videos;
create policy course_intro_videos_admin_insert on public.course_intro_videos
  for insert to authenticated
  with check ((select public.is_admin()));

drop policy if exists course_intro_videos_admin_update on public.course_intro_videos;
create policy course_intro_videos_admin_update on public.course_intro_videos
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists course_intro_videos_admin_delete on public.course_intro_videos;
create policy course_intro_videos_admin_delete on public.course_intro_videos
  for delete to authenticated
  using ((select public.is_admin()));

drop policy if exists site_settings_select on public.site_settings;
create policy site_settings_select on public.site_settings
  for select to anon, authenticated
  using (true);

drop policy if exists site_settings_super_update on public.site_settings;
create policy site_settings_super_update on public.site_settings
  for update to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));

-- ============================================================================
-- A video is either public (intro) or paid (lesson), never both
-- ============================================================================

-- On course_intro_videos and site_settings: refuse a lesson's video.
create or replace function public.intro_video_not_lesson()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb := to_jsonb(new);
  v_am text := coalesce(v_row ->> 'video_am', v_row ->> 'intro_video_am');
  v_en text := coalesce(v_row ->> 'video_en', v_row ->> 'intro_video_en');
begin
  if exists (
    select 1 from public.lesson_content c
    where c.video_id is not null
      and (c.video_id is not distinct from v_am or c.video_id is not distinct from v_en)
  ) then
    raise exception 'video_is_lesson' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- On lesson_content: refuse a video that is already a public intro video.
create or replace function public.lesson_video_not_intro()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.video_id is not null and (
    exists (
      select 1 from public.course_intro_videos v
      where v.video_am is not distinct from new.video_id or v.video_en is not distinct from new.video_id
    )
    or exists (
      select 1 from public.site_settings s
      where s.intro_video_am is not distinct from new.video_id or s.intro_video_en is not distinct from new.video_id
    )
  ) then
    raise exception 'video_is_intro' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists course_intro_videos_not_lesson on public.course_intro_videos;
create trigger course_intro_videos_not_lesson
  before insert or update on public.course_intro_videos
  for each row execute function public.intro_video_not_lesson();

drop trigger if exists site_settings_not_lesson on public.site_settings;
create trigger site_settings_not_lesson
  before insert or update on public.site_settings
  for each row execute function public.intro_video_not_lesson();

drop trigger if exists lesson_content_not_intro on public.lesson_content;
create trigger lesson_content_not_intro
  before insert or update of video_id on public.lesson_content
  for each row execute function public.lesson_video_not_intro();

-- ============================================================================
-- updated_at and the audit log (functions from 0001 and 0002)
-- ============================================================================

drop trigger if exists course_intro_videos_set_updated_at on public.course_intro_videos;
create trigger course_intro_videos_set_updated_at
  before update on public.course_intro_videos
  for each row execute function public.set_updated_at();

drop trigger if exists site_settings_set_updated_at on public.site_settings;
create trigger site_settings_set_updated_at
  before update on public.site_settings
  for each row execute function public.set_updated_at();

drop trigger if exists course_intro_videos_audit on public.course_intro_videos;
create trigger course_intro_videos_audit
  after insert or update or delete on public.course_intro_videos
  for each row execute function public.audit_content_change();

drop trigger if exists site_settings_audit on public.site_settings;
create trigger site_settings_audit
  after update on public.site_settings
  for each row execute function public.audit_content_change();

-- ============================================================================
-- Function privileges: trigger functions are never called directly
-- ============================================================================

revoke all on function
  public.intro_video_not_lesson(),
  public.lesson_video_not_intro()
from public, anon, authenticated;
