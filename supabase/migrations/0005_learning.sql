-- 0005_learning.sql
-- Phase 4: studying a course (decision 20).
--
--   lesson_progress          watched time per person and lesson, and completion
--   exercise_attempts        every "Check answers", graded on the server
--   assignment_submissions   one per person and lesson; files in the private
--                            "submissions" bucket under <course>/<user>/<lesson>/
--   lesson_questions         questions about a lesson (replies arrive in Phase 5)
--   question_replies
--   student_notes            private notes, one per person and lesson
--
-- Rules:
--   - Students change nothing directly except their own notes. Progress,
--     answers, submissions, questions and completion go through functions
--     that check the rules.
--   - Watched time grows only as fast as real time passes, and never beyond
--     the video's length. Skipping ahead does not count.
--   - A lesson is complete when 90% of the video is watched, the exercises
--     were answered once, and the assignment (if any) was submitted.
--   - In a sequential course, a lesson's content opens only when the previous
--     published lesson is completed. can_read_lesson() now checks this, so
--     videos, notes, exercises, assignment prompts and files of a locked
--     lesson stay closed. Staff are never locked.
--   - Partners see each other's progress and questions, not notes, answers or
--     submissions. Teachers see everything in their courses; admins all.
--
-- Safe to re-run.

-- ============================================================================
-- Tables
-- ============================================================================

create table if not exists public.lesson_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  -- Seconds of the video actually watched (grows with real time only).
  watched_seconds numeric(10, 2) not null default 0,
  -- Where the player last was, to resume from there.
  last_position numeric(10, 2) not null default 0,
  -- The video length used for the 90% rule.
  video_duration numeric(10, 2) not null default 0,
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key (user_id, lesson_id),
  constraint lesson_progress_values check (watched_seconds >= 0 and last_position >= 0 and video_duration >= 0)
);

create index if not exists lesson_progress_course_idx on public.lesson_progress (course_id, user_id);
create index if not exists lesson_progress_lesson_idx on public.lesson_progress (lesson_id);

create table if not exists public.exercise_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  -- {"<exercise id>": <chosen option index>, ...}
  answers jsonb not null,
  score integer not null,
  total integer not null,
  created_at timestamptz not null default now(),
  constraint exercise_attempts_score check (score >= 0 and total > 0 and score <= total)
);

create index if not exists exercise_attempts_user_lesson_idx on public.exercise_attempts (user_id, lesson_id, created_at desc);
create index if not exists exercise_attempts_course_idx on public.exercise_attempts (course_id);

create table if not exists public.assignment_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  body text not null default '',
  -- "<course>/<user>/<lesson>/<file>" inside the private submissions bucket.
  file_path text,
  file_name text,
  status text not null default 'submitted',
  feedback text,
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, lesson_id),
  constraint assignment_submissions_status_check check (status in ('submitted', 'accepted', 'needs_revision')),
  constraint assignment_submissions_body_length check (char_length(body) <= 10000),
  constraint assignment_submissions_has_content check (btrim(body) <> '' or file_path is not null),
  constraint assignment_submissions_file_path check (
    file_path is null
    or file_path like course_id::text || '/' || user_id::text || '/' || lesson_id::text || '/_%'
  )
);

create index if not exists assignment_submissions_course_idx on public.assignment_submissions (course_id, status);

create table if not exists public.lesson_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  constraint lesson_questions_body_length check (char_length(btrim(body)) between 1 and 2000)
);

create index if not exists lesson_questions_lesson_idx on public.lesson_questions (lesson_id, created_at);
create index if not exists lesson_questions_course_idx on public.lesson_questions (course_id, created_at);
create index if not exists lesson_questions_user_idx on public.lesson_questions (user_id);

create table if not exists public.question_replies (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.lesson_questions (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  -- The replier's name when they replied (students cannot read staff profiles).
  author_name text not null default '',
  body text not null,
  created_at timestamptz not null default now(),
  constraint question_replies_body_length check (char_length(btrim(body)) between 1 and 4000)
);

create index if not exists question_replies_question_idx on public.question_replies (question_id, created_at);

create table if not exists public.student_notes (
  user_id uuid not null references auth.users (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  body text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id),
  constraint student_notes_body_length check (char_length(body) <= 20000)
);

alter table public.lesson_progress enable row level security;
alter table public.exercise_attempts enable row level security;
alter table public.assignment_submissions enable row level security;
alter table public.lesson_questions enable row level security;
alter table public.question_replies enable row level security;
alter table public.student_notes enable row level security;

revoke all on public.lesson_progress, public.exercise_attempts, public.assignment_submissions,
  public.lesson_questions, public.question_replies, public.student_notes
from anon, authenticated;

grant select on public.lesson_progress, public.exercise_attempts, public.assignment_submissions,
  public.lesson_questions, public.question_replies
to authenticated;
grant select, insert, update, delete on public.student_notes to authenticated;

-- ============================================================================
-- Lesson order and locking
-- ============================================================================

-- The published lesson just before this one in its course
-- (phases in order, then lessons in order), or null for the first one.
create or replace function public.previous_lesson(p_lesson uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  with target as (
    select l.id, l.course_id, ph.position as ph_pos, ph.created_at as ph_at, ph.id as ph_id,
           l.position as l_pos, l.created_at as l_at
    from public.lessons l
    join public.phases ph on ph.id = l.phase_id
    where l.id = p_lesson
  )
  select l.id
  from target t
  join public.lessons l on l.course_id = t.course_id and l.published
  join public.phases ph on ph.id = l.phase_id
  where (ph.position, ph.created_at, ph.id, l.position, l.created_at, l.id)
      < (t.ph_pos, t.ph_at, t.ph_id, t.l_pos, t.l_at, t.id)
  order by ph.position desc, ph.created_at desc, ph.id desc, l.position desc, l.created_at desc, l.id desc
  limit 1;
$$;

-- Is this lesson open to the current user in the sequence? True when the
-- course is not sequential, for the first lesson, when the previous published
-- lesson is completed, or when this lesson was completed before.
create or replace function public.lesson_unlocked(p_lesson uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.lessons l
    join public.courses c on c.id = l.course_id
    where l.id = p_lesson
      and (
        not c.sequential
        or public.previous_lesson(l.id) is null
        or exists (
          select 1 from public.lesson_progress p
          where p.user_id = (select auth.uid())
            and p.completed_at is not null
            and p.lesson_id in (l.id, public.previous_lesson(l.id))
        )
      )
  );
$$;

-- Replaces the Phase 2 version: students also need the lesson unlocked.
create or replace function public.can_read_lesson(p_lesson uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.lessons l
    join public.courses c on c.id = l.course_id
    where l.id = p_lesson
      and (
        public.is_admin()
        or public.teaches(c.id)
        or (public.has_access(c.id) and l.published and c.published and public.lesson_unlocked(l.id))
      )
  );
$$;

-- ============================================================================
-- Policies
-- ============================================================================

-- Progress: own, partner's (shown side by side), course staff.
drop policy if exists lesson_progress_select on public.lesson_progress;
create policy lesson_progress_select on public.lesson_progress
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or user_id = (select public.partner_id())
    or (select public.is_admin())
    or public.teaches(course_id)
  );

-- Exercise attempts and submissions: own and course staff (not the partner).
drop policy if exists exercise_attempts_select on public.exercise_attempts;
create policy exercise_attempts_select on public.exercise_attempts
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()) or public.teaches(course_id));

drop policy if exists assignment_submissions_select on public.assignment_submissions;
create policy assignment_submissions_select on public.assignment_submissions
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()) or public.teaches(course_id));

-- Questions and their replies: own, partner's, course staff.
drop policy if exists lesson_questions_select on public.lesson_questions;
create policy lesson_questions_select on public.lesson_questions
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or user_id = (select public.partner_id())
    or (select public.is_admin())
    or public.teaches(course_id)
  );

drop policy if exists question_replies_select on public.question_replies;
create policy question_replies_select on public.question_replies
  for select to authenticated
  using (exists (select 1 from public.lesson_questions q where q.id = question_replies.question_id));

-- Notes: private to their writer, for lessons they can read.
drop policy if exists student_notes_select on public.student_notes;
create policy student_notes_select on public.student_notes
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists student_notes_insert on public.student_notes;
create policy student_notes_insert on public.student_notes
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_read_lesson(lesson_id));

drop policy if exists student_notes_update on public.student_notes;
create policy student_notes_update on public.student_notes
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.can_read_lesson(lesson_id));

drop policy if exists student_notes_delete on public.student_notes;
create policy student_notes_delete on public.student_notes
  for delete to authenticated
  using (user_id = (select auth.uid()));

drop trigger if exists student_notes_updated_at on public.student_notes;
create trigger student_notes_updated_at before update on public.student_notes
  for each row execute function public.set_updated_at();

-- ============================================================================
-- RPC: report the player's position
-- ============================================================================

-- Called every few seconds while the video plays, and on pause, end and tab
-- switch. Watched time grows by at most the real time since the last report
-- (and at most 30 seconds per report), so skipping ahead or a paused tab does
-- not count. The first report only starts the clock.
create or replace function public.record_progress(p_lesson uuid, p_position numeric, p_duration numeric)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_course uuid;
  v_lesson_duration integer;
  v_duration numeric;
  v_position numeric;
  v_row public.lesson_progress%rowtype;
  v_gain numeric;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not public.can_read_lesson(p_lesson) then
    raise exception 'lesson_not_available' using errcode = '42501';
  end if;
  select l.course_id, l.duration_seconds into v_course, v_lesson_duration
    from public.lessons l where l.id = p_lesson;

  -- The studio's length wins; the player's is used only when none is set.
  v_duration := case
    when v_lesson_duration > 0 then v_lesson_duration
    else least(greatest(coalesce(p_duration, 0), 0), 21600)
  end;
  v_position := least(greatest(coalesce(p_position, 0), 0), v_duration);

  select * into v_row from public.lesson_progress
    where user_id = v_uid and lesson_id = p_lesson
    for update;

  if not found then
    insert into public.lesson_progress (user_id, lesson_id, course_id, last_position, video_duration)
    values (v_uid, p_lesson, v_course, v_position, v_duration)
    returning * into v_row;
  else
    -- Real time since the last report (5% allowance for network delay),
    -- at most 30 seconds, and no more than the player actually moved forward.
    v_gain := least(greatest(extract(epoch from (now() - v_row.last_seen_at)), 0) * 1.05, 30);
    v_gain := least(v_gain, greatest(v_position - v_row.last_position, 0));
    update public.lesson_progress
      set watched_seconds = least(v_duration, watched_seconds + v_gain),
          last_position = v_position,
          video_duration = v_duration,
          last_seen_at = now()
      where user_id = v_uid and lesson_id = p_lesson
      returning * into v_row;
  end if;

  return jsonb_build_object(
    'watched', v_row.watched_seconds,
    'duration', v_row.video_duration,
    'position', v_row.last_position,
    'completed', v_row.completed_at is not null
  );
end;
$$;

-- ============================================================================
-- RPC: check a lesson's exercise answers
-- ============================================================================

-- The answers of the latest attempt, with the correct options (decision 20:
-- shown only after submitting). Null if the user has not tried yet.
create or replace function public.exercise_result(p_lesson uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_attempt public.exercise_attempts%rowtype;
begin
  if v_uid is null or not public.can_read_lesson(p_lesson) then
    return null;
  end if;
  select * into v_attempt from public.exercise_attempts
    where user_id = v_uid and lesson_id = p_lesson
    order by created_at desc
    limit 1;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'score', v_attempt.score,
    'total', v_attempt.total,
    'at', v_attempt.created_at,
    'answers', v_attempt.answers,
    'correct', coalesce((
      select jsonb_object_agg(e.id::text, k.correct_index)
      from public.exercises e
      join public.exercise_keys k on k.exercise_id = e.id
      where e.lesson_id = p_lesson
    ), '{}'::jsonb)
  );
end;
$$;

-- p_answers: {"<exercise id>": <option index>, ...} for every exercise of the lesson.
create or replace function public.submit_exercise(p_lesson uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_course uuid;
  v_total integer := 0;
  v_score integer := 0;
  v_clean jsonb := '{}'::jsonb;
  v_ex record;
  v_choice integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not public.can_read_lesson(p_lesson) then
    raise exception 'lesson_not_available' using errcode = '42501';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then
    raise exception 'answers_incomplete';
  end if;
  select l.course_id into v_course from public.lessons l where l.id = p_lesson;

  for v_ex in
    select e.id, jsonb_array_length(e.options) as option_count, k.correct_index
    from public.exercises e
    left join public.exercise_keys k on k.exercise_id = e.id
    where e.lesson_id = p_lesson
  loop
    v_total := v_total + 1;
    if jsonb_typeof(p_answers -> v_ex.id::text) is distinct from 'number' then
      raise exception 'answers_incomplete';
    end if;
    v_choice := (p_answers ->> v_ex.id::text)::numeric::integer;
    if v_choice < 0 or v_choice >= v_ex.option_count
       or (p_answers ->> v_ex.id::text)::numeric <> v_choice then
      raise exception 'answer_out_of_range';
    end if;
    if v_choice is not distinct from v_ex.correct_index then
      v_score := v_score + 1;
    end if;
    v_clean := v_clean || jsonb_build_object(v_ex.id::text, v_choice);
  end loop;

  if v_total = 0 then
    raise exception 'no_exercises';
  end if;

  insert into public.exercise_attempts (user_id, lesson_id, course_id, answers, score, total)
  values (v_uid, p_lesson, v_course, v_clean, v_score, v_total);

  return public.exercise_result(p_lesson);
end;
$$;

-- ============================================================================
-- RPC: submit (or resubmit) an assignment
-- ============================================================================

-- A first submission, or a new version after the teacher asked for a
-- revision. The student never sets the status: it is always "submitted".
-- A file must already be uploaded to the student's own folder for this lesson.
create or replace function public.submit_assignment(p_lesson uuid, p_body text, p_file_path text default null, p_file_name text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_course uuid;
  v_body text := btrim(coalesce(p_body, ''));
  v_path text := nullif(btrim(coalesce(p_file_path, '')), '');
  v_existing public.assignment_submissions%rowtype;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not public.can_read_lesson(p_lesson) then
    raise exception 'lesson_not_available' using errcode = '42501';
  end if;
  if not exists (select 1 from public.assignments a where a.lesson_id = p_lesson) then
    raise exception 'no_assignment';
  end if;
  if v_body = '' and v_path is null then
    raise exception 'empty_submission';
  end if;
  if char_length(v_body) > 10000 then
    raise exception 'submission_too_long';
  end if;
  select l.course_id into v_course from public.lessons l where l.id = p_lesson;

  if v_path is not null then
    if v_path not like v_course::text || '/' || v_uid::text || '/' || p_lesson::text || '/_%'
       or not exists (select 1 from storage.objects o where o.bucket_id = 'submissions' and o.name = v_path) then
      raise exception 'bad_file';
    end if;
  end if;

  select * into v_existing from public.assignment_submissions
    where user_id = v_uid and lesson_id = p_lesson
    for update;

  if not found then
    insert into public.assignment_submissions (user_id, lesson_id, course_id, body, file_path, file_name)
    values (v_uid, p_lesson, v_course, v_body, v_path, case when v_path is null then null else left(coalesce(p_file_name, ''), 200) end)
    returning id into v_id;
    return v_id;
  end if;

  if v_existing.status <> 'needs_revision' then
    raise exception 'already_submitted';
  end if;

  update public.assignment_submissions
    set body = v_body,
        file_path = v_path,
        file_name = case when v_path is null then null else left(coalesce(p_file_name, ''), 200) end,
        status = 'submitted',
        submitted_at = now(),
        updated_at = now()
    where id = v_existing.id;
  return v_existing.id;
end;
$$;

-- ============================================================================
-- RPC: ask a question about a lesson
-- ============================================================================

create or replace function public.ask_question(p_lesson uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_body text := btrim(coalesce(p_body, ''));
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not public.can_read_lesson(p_lesson) then
    raise exception 'lesson_not_available' using errcode = '42501';
  end if;
  if v_body = '' then
    raise exception 'empty_question';
  end if;
  if char_length(v_body) > 2000 then
    raise exception 'question_too_long';
  end if;
  insert into public.lesson_questions (user_id, lesson_id, course_id, body)
  select v_uid, l.id, l.course_id, v_body from public.lessons l where l.id = p_lesson
  returning id into v_id;
  return v_id;
end;
$$;

-- ============================================================================
-- RPC: complete a lesson
-- ============================================================================

-- Checks the requirements on the server (decision 20) and returns the next
-- lesson and whether the whole course is now complete.
create or replace function public.complete_lesson(p_lesson uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_course uuid;
  v_has_video boolean;
  v_progress public.lesson_progress%rowtype;
  v_next uuid;
  v_remaining integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not public.can_read_lesson(p_lesson) then
    raise exception 'lesson_not_available' using errcode = '42501';
  end if;
  select l.course_id, (c.video_id is not null)
    into v_course, v_has_video
    from public.lessons l
    left join public.lesson_content c on c.lesson_id = l.id
    where l.id = p_lesson;

  select * into v_progress from public.lesson_progress
    where user_id = v_uid and lesson_id = p_lesson
    for update;

  if not (found and v_progress.completed_at is not null) then
    if coalesce(v_has_video, false)
       and not (found and v_progress.video_duration > 0 and v_progress.watched_seconds >= 0.9 * v_progress.video_duration) then
      raise exception 'video_not_watched';
    end if;
    if exists (select 1 from public.exercises e where e.lesson_id = p_lesson)
       and not exists (select 1 from public.exercise_attempts a where a.user_id = v_uid and a.lesson_id = p_lesson) then
      raise exception 'exercises_not_done';
    end if;
    if exists (select 1 from public.assignments a where a.lesson_id = p_lesson)
       and not exists (select 1 from public.assignment_submissions s where s.user_id = v_uid and s.lesson_id = p_lesson) then
      raise exception 'assignment_not_submitted';
    end if;

    insert into public.lesson_progress (user_id, lesson_id, course_id, completed_at)
    values (v_uid, p_lesson, v_course, now())
    on conflict (user_id, lesson_id) do update set completed_at = now(), last_seen_at = now();
  end if;

  -- The next published lesson in the course order.
  select l.id into v_next
  from public.lessons l
  join public.phases ph on ph.id = l.phase_id
  where l.course_id = v_course and l.published and public.previous_lesson(l.id) = p_lesson
  limit 1;

  select count(*) into v_remaining
  from public.lessons l
  where l.course_id = v_course and l.published
    and not exists (
      select 1 from public.lesson_progress p
      where p.user_id = v_uid and p.lesson_id = l.id and p.completed_at is not null
    );

  return jsonb_build_object('next_lesson', v_next, 'course_complete', v_remaining = 0);
end;
$$;

-- ============================================================================
-- Storage: assignment files
--   submissions   private: "<course>/<user>/<lesson>/<file>". The student
--                 uploads and removes in their own folder of a lesson they can
--                 read; course staff read. Not the partner.
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('submissions', 'submissions', false, 10485760,
    array['application/pdf', 'image/jpeg', 'image/png', 'image/webp',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Does this storage path belong to the current user, for a lesson of that
-- course that they can read?
create or replace function public.is_own_submission_path(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (storage.foldername(p_name))[2] = (select auth.uid())::text
    and exists (
      select 1 from public.lessons l
      where l.id = public.try_uuid((storage.foldername(p_name))[3])
        and l.course_id = public.try_uuid((storage.foldername(p_name))[1])
        and public.can_read_lesson(l.id)
    );
$$;

drop policy if exists learn_submissions_select on storage.objects;
create policy learn_submissions_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'submissions'
    and (
      (storage.foldername(name))[2] = (select auth.uid())::text
      or (select public.is_admin())
      or public.teaches(public.try_uuid((storage.foldername(name))[1]))
    )
  );

drop policy if exists learn_submissions_insert on storage.objects;
create policy learn_submissions_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'submissions' and public.is_own_submission_path(name));

drop policy if exists learn_submissions_delete on storage.objects;
create policy learn_submissions_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'submissions' and (storage.foldername(name))[2] = (select auth.uid())::text);

-- ============================================================================
-- Function privileges
-- ============================================================================

revoke all on function
  public.previous_lesson(uuid),
  public.lesson_unlocked(uuid),
  public.can_read_lesson(uuid),
  public.record_progress(uuid, numeric, numeric),
  public.exercise_result(uuid),
  public.submit_exercise(uuid, jsonb),
  public.submit_assignment(uuid, text, text, text),
  public.ask_question(uuid, text),
  public.complete_lesson(uuid),
  public.is_own_submission_path(text)
from public, anon, authenticated;

grant execute on function
  public.previous_lesson(uuid),
  public.lesson_unlocked(uuid),
  public.can_read_lesson(uuid),
  public.record_progress(uuid, numeric, numeric),
  public.exercise_result(uuid),
  public.submit_exercise(uuid, jsonb),
  public.submit_assignment(uuid, text, text, text),
  public.ask_question(uuid, text),
  public.complete_lesson(uuid),
  public.is_own_submission_path(text)
to authenticated;
