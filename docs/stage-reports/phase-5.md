# Phase 5 report: Teaching and oversight

Status: **built and tested locally; waiting for Jacob's run on the real project.** The verify script passes 39 of 39 checks on the local test database. It has not been run on Supabase yet, and nothing in this phase has been used in a browser while signed in.

## What changed

- **Decision 21:**
  - admins can review and reply too, in every course;
  - teachers see student names only (no email or phone), through a database function;
  - Deactivate removes all staff roles and course assignments in one logged step; the account stays and can still sign in as a regular user;
  - students get an email when their assignment is reviewed and when their question gets a reply.
- **Migration `0006_teaching.sql`:**
  - `assignment_submissions.reviewer_name`: the name shown to the student with the feedback;
  - `review_submission()`: accept, or ask for a revision with feedback, only by the course's teacher or an admin, only while the work is waiting for review;
  - `reply_question()`: a reply, with the same rule;
  - `course_people()`: names (no contact details) of a course's students, for its teachers and admins;
  - `deactivate_staff()`: super admin only, never on themselves;
  - `admin_overview()`: the five counts on the admin page, admins only;
  - every review, reply and deactivation writes an audit row.
- **Teacher dashboard** (`/teacher`):
  - a banner naming the teacher's courses;
  - "Open lessons" buttons;
  - three tabs: student progress, assignments to review, questions with a reply box.
- **Admin pages:**
  - overview (`/admin`): five tiles, linking to the matching list; for the super admin, the six latest audit entries;
  - students (`/admin/students`, new menu item "Students"): the same three tabs for every course, with a course filter; admins also see email and phone.
- **Super admin:**
  - staff page: a Deactivate button with a confirmation step;
  - audit log (`/super/audit`, new menu item): the latest 200 entries, filtered by kind (course access, staff and roles, content, reviews and replies, accounts and couples) and by staff member.
- **Emails** (both languages, the reader's language first):
  - "Your assignment was reviewed", with the feedback;
  - "Your question was answered", with the reply.

  The student's address is looked up on the server with the Supabase secret key, and only after the database has accepted the review or reply. Without the key (or the Resend key), the review or reply is saved and the screen says the email was not sent.
- **Lesson page:**
  - the student sees who gave the feedback ("Feedback from {name}");
  - a course's teacher sees who asked each question (before, it showed "Student").

## SQL to run (in order)

1. `supabase/migrations/0006_teaching.sql`
2. `supabase/tests/verify_0006_teaching.sql`: expect **39 rows, all PASS**.

## Commands

- `npm run test`: 127 unit tests (6 new, for the two emails, including escaping of what people type).
- `npm run test:sql`: all six migrations run twice, then the six verify scripts (47 + 59 + 11 + 37 + 65 + 39 PASS).
- Mutation test of the 0006 verify script: 15 deliberate breakages of 0006 (missing permission checks, missing audit, missing names, deactivating oneself, and others). All 15 were caught.
- Type check and lint: clean.
- `npm run build`: passes (see "Production build" below).

## What was tested

- On the local test database (`verify_0006_teaching.sql`):
  - teacher A sees only course A's submissions, questions and progress, and cannot list course B's students;
  - teacher A cannot read student profiles (email, phone);
  - teacher B cannot review or reply in course A; students (even the partner) cannot review or reply;
  - a revision needs feedback; reviewed work cannot be reviewed again until the student resubmits;
  - the course teacher and an admin can review and reply; the student and partner see the reply with the name; a student of another course does not;
  - admins cannot change roles; nobody writes the roles table directly; the super admin cannot change their own role or deactivate themselves; admins cannot deactivate;
  - a deactivated teacher loses roles, course assignments, lesson content and submissions at once;
  - only the super admin reads the audit log; reviews, replies and deactivations are logged;
  - a forged `user_metadata` role is ignored throughout.
- Every new page returns 200 from the dev server and shows the login prompt to visitors.

## What was NOT tested

- The verify script on the real Supabase project.
- All signed-in pages in a browser: the teacher dashboard, admin overview, students page, staff Deactivate and the audit log with its filters.
- The emails actually arriving (they need the Supabase secret key in `.env.local`).
- Phone widths (360 and 390 px) for the new pages.
- Opening a student's uploaded file from the review card.

## What to check in Chrome

See the step-by-step in the chat. In short: run 0006 and its verify script, add the secret key, then as a teacher (incognito) review an assignment and reply to a question, and as the student see the feedback and the emails.

## Production build

`npm run build` passes (Next.js 16.5.1; all routes, including the new `/admin/students` and `/super/audit`). The Resend key is not in any browser file. The Supabase secret key is not set yet, so it could not be checked; it is only read in server-only modules.
