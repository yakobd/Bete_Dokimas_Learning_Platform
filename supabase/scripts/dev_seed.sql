-- dev_seed.sql
-- SAMPLE CONTENT for development only. Run in the Supabase SQL editor after 0002.
-- Safe to run more than once (existing rows are left alone).
-- Remove it all with supabase/scripts/dev_seed_remove.sql (also before launch).
--
-- Everything is marked "(Sample)" / "(ናሙና)" and uses fixed ids starting with
-- 5a3e0000-, so it is easy to find and delete. No videos: add your own test
-- video in the content studio.
--
--   2 course types (published)
--   3 instructors
--   course A  published: 2 phases, 4 lessons (one a draft), 1 exercise, 1 assignment
--   course B  published: 1 phase, 2 lessons
--   course C  draft:     1 phase, 1 lesson (visitors must not see it)

insert into public.course_types (id, slug, icon, title_am, title_en, description_am, description_en, position, published) values
  ('5a3e0000-0000-4000-8000-000000000001', 'sample-pre-marriage', 'rings',
    '(ናሙና) የቅድመ ጋብቻ ትምህርት', '(Sample) Pre-marriage teaching',
    'ለጋብቻ የሚዘጋጁ ጥንዶች የሚማሩት መሠረታዊ ትምህርት።', 'Core teaching for couples preparing for marriage.', 100, true),
  ('5a3e0000-0000-4000-8000-000000000002', 'sample-family-life', 'home',
    '(ናሙና) የቤተሰብ ሕይወት', '(Sample) Family life',
    'ከሠርግ በኋላ ስለሚጀመረው የቤተሰብ ሕይወት።', 'On the family life that begins after the wedding.', 101, true)
on conflict (id) do nothing;

insert into public.instructors (id, name_am, name_en, role_am, role_en, bio_am, bio_en) values
  ('5a3e0000-0000-4000-8000-000000000011', '(ናሙና) መምህር ሀ', '(Sample) Teacher A', 'ካህን', 'Priest',
    'ይህ የናሙና መምህር ካርድ ነው።', 'This is a sample instructor card.'),
  ('5a3e0000-0000-4000-8000-000000000012', '(ናሙና) መምህር ለ', '(Sample) Teacher B', 'የቤተሰብ አማካሪ', 'Family counsellor',
    'ይህ የናሙና መምህር ካርድ ነው።', 'This is a sample instructor card.'),
  ('5a3e0000-0000-4000-8000-000000000013', '(ናሙና) መምህር ሐ', '(Sample) Teacher C', 'ዲያቆን', 'Deacon',
    'ይህ የናሙና መምህር ካርድ ነው።', 'This is a sample instructor card.')
on conflict (id) do nothing;

insert into public.courses (id, type_id, instructor_id, slug, title_am, title_en, summary_am, summary_en, about_am, about_en,
  outcomes_am, outcomes_en, sequential, position, published) values
  ('5a3e0000-0000-4000-8000-000000000021', '5a3e0000-0000-4000-8000-000000000001', '5a3e0000-0000-4000-8000-000000000011',
    'sample-marriage-teaching', '(ናሙና) ጋብቻ በቤተ ክርስቲያን ትምህርት', '(Sample) Marriage in the teaching of the Church',
    'የጋብቻ ምሥጢር ትርጉም እና ለጋብቻ መዘጋጀት።', 'What the sacrament of marriage means, and how to prepare for it.',
    E'ይህ የናሙና ኮርስ ነው። የኮርሱ ገጽ እንዴት እንደሚታይ ለማየት ብቻ የተዘጋጀ ነው።\n\nእውነተኛው ይዘት በቤተ ዶኪማስ ይጫናል።',
    E'This is a sample course, made only to see how a course page looks.\n\nThe real content will be added by Bete Dokimas.',
    array['የጋብቻ ምሥጢር ትርጉም', 'በጥንዶች መካከል መግባባት', 'ለሠርጉ ቀን መዘጋጀት'],
    array['What the sacrament of marriage means', 'Communication between partners', 'Preparing for the wedding day'],
    true, 100, true),
  ('5a3e0000-0000-4000-8000-000000000022', '5a3e0000-0000-4000-8000-000000000001', '5a3e0000-0000-4000-8000-000000000012',
    'sample-wedding-preparation', '(ናሙና) ለሠርግ መዘጋጀት', '(Sample) Getting ready for the wedding',
    'ሠርጉን ማቀድ እና ቤተሰቦችን ማሳተፍ።', 'Planning the wedding and involving both families.',
    'ይህ የናሙና ኮርስ ነው።', 'This is a sample course.',
    array['ሠርጉን በጊዜ ማቀድ'], array['Planning the wedding in good time'],
    false, 101, true),
  ('5a3e0000-0000-4000-8000-000000000023', '5a3e0000-0000-4000-8000-000000000002', '5a3e0000-0000-4000-8000-000000000013',
    'sample-first-year', '(ናሙና) የመጀመሪያው ዓመት', '(Sample) The first year',
    'ረቂቅ ኮርስ፦ ጎብኚዎች ሊያዩት አይገባም።', 'A draft course: visitors must not see it.',
    'ይህ የናሙና ረቂቅ ኮርስ ነው።', 'This is a sample draft course.',
    '{}', '{}', true, 102, false)
on conflict (id) do nothing;

insert into public.phases (id, course_id, title_am, title_en, position) values
  ('5a3e0000-0000-4000-8000-000000000031', '5a3e0000-0000-4000-8000-000000000021', 'መግቢያ', 'Introduction', 0),
  ('5a3e0000-0000-4000-8000-000000000032', '5a3e0000-0000-4000-8000-000000000021', 'መግባባት', 'Communication', 1),
  ('5a3e0000-0000-4000-8000-000000000033', '5a3e0000-0000-4000-8000-000000000022', 'ዝግጅት', 'Preparation', 0),
  ('5a3e0000-0000-4000-8000-000000000034', '5a3e0000-0000-4000-8000-000000000023', 'መጀመሪያ', 'Beginning', 0)
on conflict (id) do nothing;

-- course_id is filled in from the phase by the database.
insert into public.lessons (id, phase_id, title_am, title_en, duration_seconds, position, published) values
  ('5a3e0000-0000-4000-8000-000000000041', '5a3e0000-0000-4000-8000-000000000031', 'የጋብቻ ትርጉም', 'What marriage means', 900, 0, true),
  ('5a3e0000-0000-4000-8000-000000000042', '5a3e0000-0000-4000-8000-000000000031', 'የቤተ ክርስቲያን ሚና', 'The role of the Church', 1200, 1, true),
  ('5a3e0000-0000-4000-8000-000000000043', '5a3e0000-0000-4000-8000-000000000032', 'መደማመጥ', 'Listening to each other', 1080, 0, true),
  ('5a3e0000-0000-4000-8000-000000000044', '5a3e0000-0000-4000-8000-000000000032', 'ይቅር መባባል', 'Forgiving each other', 960, 1, false),
  ('5a3e0000-0000-4000-8000-000000000045', '5a3e0000-0000-4000-8000-000000000033', 'ሠርጉን ማቀድ', 'Planning the wedding', 840, 0, true),
  ('5a3e0000-0000-4000-8000-000000000046', '5a3e0000-0000-4000-8000-000000000033', 'ቤተሰቦችን ማሳተፍ', 'Involving the families', 720, 1, true),
  ('5a3e0000-0000-4000-8000-000000000047', '5a3e0000-0000-4000-8000-000000000034', 'አዲስ ቤት', 'A new home', 600, 0, true)
on conflict (id) do nothing;

insert into public.lesson_content (lesson_id, video_id, notes_am, notes_en)
select l.id, null, 'የናሙና ማስታወሻ። እውነተኛው ማስታወሻ በኋላ ይጨመራል።', 'Sample notes. The real notes come later.'
from public.lessons l
where l.id::text like '5a3e0000-%'
on conflict (lesson_id) do nothing;

insert into public.exercises (id, lesson_id, question_am, question_en, options, position) values
  ('5a3e0000-0000-4000-8000-000000000051', '5a3e0000-0000-4000-8000-000000000041',
    'ይህ የናሙና ጥያቄ ነው። የትኛው መልስ ትክክል ነው?', 'This is a sample question. Which answer is correct?',
    '[{"am": "የመጀመሪያው መልስ", "en": "The first answer"}, {"am": "ሁለተኛው መልስ", "en": "The second answer"}, {"am": "ሦስተኛው መልስ", "en": "The third answer"}]',
    0)
on conflict (id) do nothing;

insert into public.exercise_keys (exercise_id, correct_index) values
  ('5a3e0000-0000-4000-8000-000000000051', 0)
on conflict (exercise_id) do nothing;

insert into public.assignments (lesson_id, prompt_am, prompt_en) values
  ('5a3e0000-0000-4000-8000-000000000042',
    'የናሙና የቤት ሥራ፦ ስለዚህ ትምህርት ሁለት ዓረፍተ ነገሮች ይጻፉ።', 'Sample assignment: write two sentences about this lesson.')
on conflict (lesson_id) do nothing;

select
  (select count(*) from public.course_types where id::text like '5a3e0000-%') as course_types,
  (select count(*) from public.instructors where id::text like '5a3e0000-%') as instructors,
  (select count(*) from public.courses where id::text like '5a3e0000-%') as courses,
  (select count(*) from public.lessons where id::text like '5a3e0000-%') as lessons;
