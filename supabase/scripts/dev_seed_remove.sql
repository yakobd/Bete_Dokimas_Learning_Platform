-- dev_seed_remove.sql
-- Removes the sample content added by dev_seed.sql, and nothing else.
-- Run in the Supabase SQL editor. Safe to run more than once.
--
-- Deleting the courses also deletes their phases, lessons, notes, exercises,
-- answers and assignments. If you attached files or images to the sample
-- content in the studio, delete those from the studio first: storage files
-- are not removed by SQL.

delete from public.courses where id::text like '5a3e0000-%';
delete from public.instructors where id::text like '5a3e0000-%';
delete from public.course_types where id::text like '5a3e0000-%';

select
  (select count(*) from public.course_types where id::text like '5a3e0000-%') as course_types_left,
  (select count(*) from public.instructors where id::text like '5a3e0000-%') as instructors_left,
  (select count(*) from public.courses where id::text like '5a3e0000-%') as courses_left,
  (select count(*) from public.lessons where id::text like '5a3e0000-%') as lessons_left;
