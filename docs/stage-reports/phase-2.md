# Phase 2 report: Course catalogue and content studio

Status: **built and tested on the real project.** The verify script passes 59 of 59 checks on Supabase. Jacob built on the sample course in the studio and every step worked (video, exercise, file, reorder, publish, cover, public page).

## What changed

- **Decision 17:** lesson videos are unlisted YouTube videos. Only the video ID is stored, in the gated `lesson_content` table.
- **Database** (`supabase/migrations/0002_content.sql`):
  - **Public outline tables:** `course_types`, `instructors` (with an optional link to a teacher account), `courses`, `phases`, `lessons`.
    - Visitors see only what is published, and a course only if its type is published too.
  - **Gated tables:** `lesson_content` (video ID and notes), `lesson_files`, `exercises`, `exercise_keys` (the correct answers) and `assignments`.
    - Until Phase 3 adds approved students, only staff can read them.
    - Teachers read everything in the courses they teach (drafts included) and change nothing.
    - The answers are for course staff only, never for lesson readers.
  - `course_teachers`: only a super admin assigns, and only to accounts with the teacher role. Taking away the teacher role cuts access at once.
  - **Helpers:** `teaches(course)`, `has_access(course)` (staff only for now; Phase 3 adds students), `can_read_lesson(lesson)`, `is_lesson_staff(lesson)`.
  - **Rules the database enforces:**
    - Web addresses in lower case.
    - Video IDs of 11 characters.
    - Every exercise has 2 to 6 options, each in both languages.
    - The answer is always one of the options, even when options are removed.
    - Lesson files sit in their own lesson's folder.
    - A lesson always belongs to its phase's course.
  - **Audit log:** every content change is logged, and publishing and unpublishing get their own entries.
  - **Storage:**
    - `public-media` is public: covers and photos, 5 MB, JPG/PNG/WebP.
    - `lesson-files` is private: 20 MB, PDF, images, MP3/M4A. A file opens only for someone who may read its lesson.
- **Verify script** (`supabase/tests/verify_0002_content.sql`): 59 checks, covering:
  - visitor and student;
  - teacher of their own course, another teacher, and an account assigned to a course without the teacher role;
  - admin and super admin;
  - storage rules and function permissions.
- **Content studio** (`/admin/content`, plus "Content" in the admin header):
  - The tree course type → course, with publish switches and ↑ ↓ ordering.
  - Course type page: titles, description, icon, web address.
  - Instructors page: name, title, biography, photo, and the optional teacher account link.
  - Course page: details, cover image, publish switch, a "Public page" link, and the phases and lessons (add, rename, reorder, publish, delete).
  - Lesson page:
    - Titles and notes.
    - The YouTube link, with the video shown and its length read from the player. A private or non-embeddable video gets a clear message.
    - Multiple-choice exercises with the correct answer marked, the assignment prompt, and file attachments (opened with a one-minute link).
  - Deleting a course or lesson that is published is blocked until it is moved back to draft, and so is deleting a phase with published lessons. Deleting also removes the files from storage.
- **Staff page:** a "Teaches" column where the super admin ticks the courses each teacher teaches.
- **Public pages:**
  - `/courses`: course type cards.
  - `/types/<web address>`: one card per instructor's course.
  - `/courses/<web address>`: the course preview, with lesson titles only and lock icons.
    - The preview never reads videos or notes.
    - Visitors get "Register and request access". Students get "Access requests open soon" until Phase 3.
    - Staff see drafts, marked "Draft: only staff can see this page".
- **Header:** visitors get Home and Courses; students and teachers also get Courses.
- **Sample content:**
  - `supabase/scripts/dev_seed.sql` adds 2 types, 3 instructors and 3 courses (one of them a draft), all marked "(Sample)" / "(ናሙና)".
  - `dev_seed_remove.sql` removes exactly that content.
- **Strings:** 122 new strings in each language.

## SQL that was run (in order)

1. `supabase/migrations/0002_content.sql`: Success.
2. `supabase/tests/verify_0002_content.sql`: **59 of 59 PASS** on the real project.
3. `supabase/scripts/dev_seed.sql`: 2 course types, 3 instructors, 3 courses, 7 lessons.
4. `supabase/migrations/0003_instructor_columns.sql`: Success.
5. `supabase/tests/verify_0003_instructor_columns.sql`: **11 of 11 PASS** on the real project.

## Commands

- `npm run test`: 97 unit tests. New ones cover web addresses, durations, exercise checks, upload limits and safe file names, error messages, and avatar initials.
- `npm run test:sql`: all three migrations run twice, then the three verify scripts (47 + 59 + 11 PASS).
- `npm run typecheck`, `npm run lint`: clean.
- `npm run build`: production build passes (Node 20 compatible). Checked with `npm run start`:
  - the public pages answer, and the draft course gives "not found";
  - noindex is still on;
  - the preview HTML contains no video ID.

## What was tested

- **SQL:**
  - 59/59 on the real project and locally.
  - Six deliberate breaks of the migration were each caught by the verify script. Examples: content readable by anyone, teachers without the role still counted, admins able to assign teachers, the files bucket open, answers readable by lesson readers.
  - The sample scripts (locally): they run twice without duplicates, visitors see only the 2 published sample courses, and the removal script leaves nothing behind.
- **Studio, by Jacob in Chrome:** every step of the Part B checklist worked:
  - YouTube video shown and its length filled in;
  - exercise answer changed;
  - PDF uploaded and opened;
  - lessons reordered and a lesson's publish switch flipped;
  - cover uploaded;
  - the public page showed the draft badge and no video.
- **Public pages, signed out, in Edge** at 360, 390 and 1280 px in both languages: no sideways scrolling.
  - The draft course gives "not found".
  - Unpublished lessons do not appear.
  - The type page shows only published courses.
- **Signed out**, every studio page asks to log in, and a malformed lesson address gives "not found".

## What was NOT tested

- **The studio as a plain admin**, not super admin. The same database rules apply, and the verify script tests them as an admin.
- **A teacher's view of a draft course preview.** The database rule is tested; the page itself was not opened as a teacher.
- **Very large uploads close to the limits** (5 MB images, 20 MB files) and slow connections.
- **Audio attachments** (only a PDF was tried).
- **Deleting** a course type, instructor, course, phase or lesson through the studio. The removal of their storage files was not checked either.
- Real phones (Phase 7).

## Tightening done at the end of the phase (decision 18)

- **Migration `0003_instructor_columns.sql`:** visitors can no longer read `instructors.user_id`, the teacher account a card is linked to. Every other column, and which cards they see, is unchanged. Signed-in users still can: column rights are per database role, not per person, and the ID gives no access to anything.
- **Verify script `verify_0003_instructor_columns.sql`:** 11 checks.
  - 11/11 on the real project and locally. Without the migration, exactly the two visitor checks fail.
  - Afterwards, signed out, the public pages still show the sample instructor cards. Teacher C stays hidden: their only course is a draft.

## What to check in Chrome

- `http://localhost:3030/am/courses`: the two sample course types. Click into **(ናሙና) የቅድመ ጋብቻ ትምህርት**, then **ቅድመ እይታ** on a course.
- The same in English (`/en/courses`).
- Phone view (F12, then Ctrl+Shift+M, width 360 and 390).
- The Amharic of the new strings: `src/messages/am.json`, sections `studio` and `course`.

## Before launch

Run `supabase/scripts/dev_seed_remove.sql`. First delete any files or images you added to the sample content in the studio.
