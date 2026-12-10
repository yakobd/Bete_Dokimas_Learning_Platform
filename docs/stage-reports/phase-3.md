# Phase 3 report: Enrolment and approval

Status: **built and tested on the real project.** The verify script passes 37 of 37 checks on Supabase. Jacob ran the two-window test (register with a course, confirm, approve, email, revoke, re-approve, request a second course, reject) and reported that every step worked.

## What changed

- **Decision 19:** how course requests work.
  - One request covers the couple.
  - Requests never expire.
  - A student cannot ask again after a rejection or revocation; the admin re-approves from the history.
  - A course chosen on the register form becomes a request when the email is confirmed.
- **Database** (`supabase/migrations/0004_access.sql`):
  - **`course_access`:** one row per person per course, with:
    - status: pending, approved, rejected or revoked;
    - who asked and when, who decided and when, and an optional note.
  - **Who can read it:**
    - students: their own rows and their partner's;
    - teachers: the rows of the courses they teach;
    - admins: all rows.
    - Nobody writes the table directly.
  - **`request_course(course)`:**
    - A student asks for a published course, for themselves and, if linked, for their partner.
    - Asking twice changes nothing.
    - Staff and draft courses are refused.
  - **`decide_access(ids, status)`:** admins and super admins only. The allowed changes are:
    - pending → approved or rejected;
    - approved → revoked;
    - rejected or revoked → approved.
    - If any id is unknown or already changed, nothing is saved.
  - **Automatic rules:**
    - When partners link later, the new partner gets the same pending requests.
    - A course chosen at sign-up becomes a request once the email is confirmed. A bad or draft course is ignored, and sign-up still works.
  - **`has_access(course)`:** staff, or an approved request. Revoking closes videos, notes, exercises and files immediately.
  - **Audit log:** every request and decision is logged, with who did it.
- **Verify script** (`supabase/tests/verify_0004_access.sql`): 37 checks, covering:
  - visitor, student, partner, unrelated student;
  - teacher of the course, another teacher, admin and super admin;
  - linking later, and a course chosen at sign-up.
- **Course page** (`/courses/<web address>`), the box on the right:
  - Visitors: "Register and request access" opens the register form with the course already chosen.
  - Students:
    - Request access (noting that the request also goes to the partner);
    - Awaiting approval, with the request date;
    - Approved;
    - Not approved or Access removed, with the phone number.
- **Register form:** "Course you are requesting", listing the published courses, or "I will choose later".
- **Student dashboard** (`/me`):
  - approved courses;
  - waiting requests with the 4-step timeline;
  - not-approved and removed courses;
  - "Other courses" with Preview and Request access. Staff do not get Request buttons.
- **Admin queue** (`/admin/requests`, "Requests" in the admin menu with the number waiting):
  - Partners' requests for the same course share one card: Approve both, Approve: [name], Reject.
  - The history (latest 200 decisions) with Revoke and Re-approve.
  - Reject and Revoke ask to confirm.
- **Approval email:**
  - Sent from the server through the Resend API (`src/lib/email/`), to each person approved.
  - Both languages: the reader's own first.
  - Brand colours and a button to the course.
  - If the email cannot be sent, the approval still stands and the admin is told to call.
- **Settings:**
  - `RESEND_API_KEY` (and an optional `EMAIL_FROM`) added to `.env.example`.
  - The key stays on the server.
- **Strings:** 10 new strings in each language. One unused string removed.
- **Screenshot script:** accepts addresses with `?…`.

## SQL that was run (in order)

1. `supabase/migrations/0004_access.sql`: Success.
2. `supabase/tests/verify_0004_access.sql`: **37 of 37 PASS** on the real project.

## Commands

- `npm run test`: 108 unit tests. New ones cover request states and errors, and the approval email: language order, both links, safe handling of names with special characters.
- `npm run test:sql`: all four migrations run twice, then the four verify scripts (47 + 59 + 11 + 37 PASS).
- `npm run typecheck`, `npm run lint`: clean.
- `npm run build`: production build passes. The Resend key and the email code are not in any browser file.

## What was tested

- **SQL:**
  - 37/37 on the real project and locally.
  - 13 deliberate breaks of the migration were each caught by the verify script. Examples:
    - access ignoring the status;
    - requests readable by anyone;
    - students allowed to write the table or decide;
    - drafts requestable;
    - approved → rejected allowed;
    - no partner sharing;
    - sign-up requests before email confirmation;
    - no audit row.
- **In Chrome, by Jacob, with two windows:**
  - register from the course page with the course preselected;
  - email confirmation;
  - pending on the dashboard;
  - approve from the queue;
  - approval email;
  - revoke, re-approve;
  - request a second course, reject.
  - The server log matches: four decisions, no email errors.
  - Both approval emails (approve and re-approve) arrived in the Gmail **Primary** inbox, not Spam or Promotions, with the sender name "Bete Dokimas", the same as the confirmation email. The test account's language was English, so the English text came first.
- **Signed out:** the register page preselects the course from the link and does not list the draft course. Checked at 360 px in Amharic.

## What was NOT tested

- **A linked couple in the browser:** "Approve both" and "Approve: [name]" on a two-person card, and a request reaching both partners. The database side is covered by the verify script.
- **Partners linking after a request,** and a course chosen at sign-up together with a partner code (database side covered).
- **The "email was not sent" path** (no key, or a key Resend refuses).
- **The approval email in other mail apps** (Outlook, Apple Mail) and whether it lands in spam there.
- **A plain admin** (not super admin) and a teacher, in the browser.
- **Signed-in screens at 360 and 390 px** (the screenshot script works signed out only).
- **Two admins deciding the same request at once.** The database refuses the second decision; the message in the page was not seen.
- Real phones (Phase 7).

## What to check in Chrome

- `/am/me` as a student: the waiting timeline and "Other courses" in Amharic at 360 px (F12, then Ctrl+Shift+M).
- `/am/admin/requests` as admin at 360 px: the cards and the history table (it scrolls sideways).
- The Amharic of the new strings: `src/messages/am.json`, sections `toast`, `access`, `course` and `admin`.

## Before launch

- In Phase 7, make a separate Resend key for the VPS. The local test used an existing key.
- Delete the test student accounts (Supabase → Authentication → Users). Their requests are removed with them.
- Run `supabase/scripts/dev_seed_remove.sql` (from Phase 2).
