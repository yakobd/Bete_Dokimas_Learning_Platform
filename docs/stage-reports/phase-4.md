# Phase 4 report: Learning experience

Status: **built and tested on the real project.** The verify script passes 65 of 65 checks on Supabase. Jacob studied the sample course end to end in Chrome phone view as the test student and reported that every step worked:
- the video's progress went up while playing;
- skipping ahead did not count;
- the speed was reset to normal;
- exercises were graded and the correct option shown;
- an assignment with a PDF was submitted;
- a question was asked;
- notes were saved;
- three lessons were completed, with the congratulations card;
- the staff view worked.

## What changed

- **Decision 20:**
  - correct answers are shown after "Check answers";
  - one attempt at the exercises is enough to complete the lesson;
  - submitting the assignment is enough to move on;
  - a lesson counts as watched at 90%;
  - progress is per partner;
  - lessons already completed stay open.
- **Database** (`supabase/migrations/0005_learning.sql`):
  - **`lesson_progress`:** watched seconds, last position (to resume) and completion, per person and lesson.
    - Written only by `record_progress()`.
    - Each report adds at most the real time since the previous one (30 s at most), and never more than the player moved forward. So skipping, jumping back, a paused video or a tab left open add nothing.
    - Capped at the video length set in the studio.
  - **`exercise_attempts` and `submit_exercise()`:**
    - every attempt is graded in the database;
    - the correct options come back only after an attempt (`exercise_result()`);
    - the answer table stays closed to students.
  - **`assignment_submissions` and `submit_assignment()`:**
    - one per person and lesson;
    - resubmitting is possible only after a revision request;
    - the status is never set by the student;
    - files go in the private `submissions` bucket under `<course>/<student>/<lesson>/`, 10 MB at most: PDF, JPG, PNG, WebP or Word.
  - **`lesson_questions` and `ask_question()`:** seen by the asker, their partner, the course teacher and admins. `question_replies` is ready for Phase 5 and has no way to write yet.
  - **`student_notes`:** private to the writer. Not even admins can read them.
  - **`complete_lesson()`:** checks 90% watched, exercises answered and assignment submitted. It returns the next lesson and whether the course is finished; draft lessons don't count.
  - **Sequential locks:**
    - `can_read_lesson()` now also requires the lesson to be open: the previous published lesson completed, or the lesson itself completed before.
    - A locked lesson's video, notes, exercises, assignment and files stay closed.
    - Staff are never locked.
  - **Who sees what:**
    - Partners see each other's progress and questions, not answers, submissions or notes.
    - Teachers see everything in their own courses.
    - Revoking access closes every lesson at once.
- **Verify script** (`supabase/tests/verify_0005_learning.sql`): 65 checks covering:
  - locks;
  - watched time (skipping, going back, pausing, long gaps, fast repeats, the length cap);
  - completion rules;
  - grading and hidden answers;
  - uploads and submissions;
  - questions, notes, and who sees progress;
  - revocation.
- **Pages:**
  - **Dashboard (`/me`):**
    - per approved course: a progress ring, "X of Y lessons done", the next lesson, Start/Continue and Outline;
    - the couple card shows both partners' progress per course.
  - **Course outline (`/learn/<course>`):**
    - done, open and locked lessons, with a progress bar;
    - a button to the next lesson;
    - "Staff preview" for staff.
  - **Lesson page (`/lessons/<id>`):**
    - **YouTube player:**
      - resumes where the student stopped;
      - reports progress every 10 s and on pause, end, tab switch and leaving;
      - stays at normal speed.
    - **Requirements bar** with the watched %; **Complete lesson**, then **Next lesson**; the congratulations card at the end of the course.
    - **Tabs:**
      - Notes and attachments (one-minute links, opened in a new tab that works on phones);
      - Exercises;
      - Assignment (text and optional file, status and feedback);
      - Questions;
      - My notes (saved automatically).
    - The outline at the side, or below on phones.
  - **Course page:** approved students and staff get "Open lessons".
  - **New screens:** "This course is not open to you yet" and "This lesson is locked".
- **Code:**
  - `src/lib/learning/`: lesson order, locks and percentages (unit-tested, same rules as the database), and the data readers.
  - The YouTube loader is shared by the studio and the lesson player.
- **Strings:** 12 new strings in each language.

## SQL that was run (in order)

1. `supabase/migrations/0005_learning.sql`: Success.
2. `supabase/tests/verify_0005_learning.sql`: **65 of 65 PASS** on the real project.

## Commands

- `npm run test`: 121 unit tests. New ones cover lesson order, locks, next lesson, percentages, the 90% rule and the submission file limits.
- `npm run test:sql`: all five migrations run twice, then the five verify scripts (47 + 59 + 11 + 37 + 65 PASS).
- `npm run typecheck`, `npm run lint`: clean.
- `npm run build`: production build passes. The Resend key is not in any browser file.

## What was tested

- **SQL:**
  - 65/65 on the real project and locally.
  - 17 deliberate breaks of the migration were each caught by the verify script. Examples:
    - locks removed;
    - skipping counted;
    - the 30-second limit removed;
    - the player's length used instead of the studio's;
    - each completion requirement removed;
    - answers shown before an attempt;
    - partners reading submissions;
    - admins reading notes;
    - uploads into any folder;
    - resubmitting at any time.
- **In Chrome, by Jacob, phone view (360 px), with a real unlisted video:**
  - dashboard;
  - start;
  - progress while playing;
  - the skip test;
  - the speed test;
  - exercises (empty check, grading, correct option);
  - completion and next lesson;
  - assignment with a PDF, which opened;
  - question;
  - notes kept after a reload;
  - completing the course with the congratulations card;
  - 100% on the dashboard;
  - the staff view with the student's question.
- **Signed out:** the outline and lesson pages ask to log in; a malformed lesson address gives "not found".

## What was NOT tested

- **A linked couple in the browser:** the partner's progress bars in the couple card, and a partner seeing the other's question. The database side is covered by the verify script.
- **A course that is not sequential,** in the browser (database side covered).
- **Resubmitting after a revision request:** teachers ask for revisions in Phase 5 (database side covered).
- **A Word (.docx) or image upload,** and a file over 10 MB (only a PDF was tried).
- **Very slow connections:** progress reports that fail are not retried. The next report counts at most 30 s again, so a dropped report costs a few seconds of credit at most.
- **iPhone Safari and the Android browser** (Phase 7, real phones).
- **A teacher** (not admin) opening lessons.
- **The lesson page in English at 390 px and 1280 px;** checked by Jacob at 360 px.

## What to check in Chrome

- `/am/me`, `/am/learn/sample-marriage-teaching` and a lesson, at 360 and 390 px, in both languages.
- The Amharic of the new strings: `src/messages/am.json`, section `lesson` (the last 12 entries).

## Before launch

- Delete the test video from YouTube, or keep it for later tests. Remove it from the sample lesson, or remove all sample content with `supabase/scripts/dev_seed_remove.sql`.
- Delete the test student accounts. Their progress, answers, submissions, questions and notes are removed with them. The files they uploaded stay in the `submissions` bucket and must be deleted there (Storage → submissions).
