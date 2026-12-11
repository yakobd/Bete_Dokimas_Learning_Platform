# Decisions

Settled decisions, newest last. These win over PROJECT_BRIEF.md where they differ. Change one only with Jacob's agreement, and add a new dated entry instead of editing an old one.

## 2026-12-03

1. **Learners without a partner.**
   - A profile can exist without a couple, because some planned course types (singleness, monasticism) are not for couples.
   - A `couples` row is created only when someone generates or uses an invite code. A couple has at most two members.
   - The invite code stops working once the second person joins.
   - Partners can link at registration or later from the dashboard. Only an admin can unlink.
2. **Roles.**
   - `user_roles` has one row per (user, role), so one person can hold several roles (for example teacher and admin).
   - A super admin can make another super admin. The first super admin is set up by a SQL script Jacob runs.
   - Students have no row. Nobody changes their own role.
3. **Sign-up.**
   - Email confirmation is on.
   - The partner code and course request typed on the register form are sent with the sign-up. The database trigger that creates the profile checks the code, links the couple and creates the `pending` request.
   - Auth and app emails are one bilingual message, Amharic first.
4. **Domain:** `learn.betedokimas.com`.
5. **Next.js version:** the current stable major that runs on the VPS's Node 20 (20.9 or later), not Next 14 like the other two repos. Exact version pinned in Phase 0.
6. **Plan:** docs/PLAN.md (10 phases, 0 to 9) replaces the brief's staged plan. The site is deployed at the end of every phase, starting with Phase 0.
7. **Who runs what.**
   - Claude runs local commands (install, build, tests, commits).
   - Jacob runs SQL in the Supabase SQL editor, works the dashboards and runs VPS commands.
   - Secrets stay with Jacob.
8. **Supabase:** a new free Supabase organization holds this project.
9. **One Supabase project until launch**, used for both development and production. Test data is removed in Phase 9.
10. **Git:** branch `main`. Commits after each step, pushed at the end of each phase after Jacob's OK. No Claude co-author or attribution lines in commits.

## 2026-12-08

11. **Deploy once, near the end.** This replaces decision 6's "deployed at the end of every phase".
    - Phases 0 to 6 are built and tested locally. Jacob tests on his phone over home Wi-Fi against the dev server.
    - Code is still pushed to GitHub at the end of every phase.
    - Deployment is Phase 7, right before the PWA (Phase 8) and Google Play (Phase 9) phases, because both need the live HTTPS site.
    - Launch is now Phase 10, and test data is removed then (this updates decision 9).
    - To keep the late deploy safe: Node 20 compatibility from day one, VPS information read early, and a production build check at the end of every phase.

## 2026-12-09

12. **Test in Chrome until the deploy.** This replaces the phone-over-Wi-Fi testing in decision 11.
    - In Phases 0 to 6, Jacob tests in Chrome on his computer, in phone view (360 to 390 px), at `http://localhost:3030`. Claude keeps taking 360 and 390 px screenshots at every check.
    - Why: phone testing over Wi-Fi needs firewall changes and an address that changes. Chrome's phone view shows the same layout, and the fonts are web fonts, so Ge'ez text looks the same.
    - What Chrome cannot show: real touch, the on-screen keyboard covering fields, iPhone Safari, slow mobile networks, and YouTube playback on phones. These are tested on real phones after the deploy in Phase 7, before the PWA phase.
13. **VPS information is read at the start of Phase 7**, not in Phase 0. Until then, Node 20 compatibility and the production build check at the end of each phase keep the deploy safe.
14. **Logo.** The file in `brand/` is the confirmed official logo. There is no separate emblem file, so Claude cut the emblem (the part above the name) out of it with `scripts/make-emblem.mjs`: not redrawn, recolored or stretched, and centred on the logo's own navy. The favicon and app icons use the emblem.
15. **Google Play: organization account.** Bete Dokimas is a registered business. The account needs a D-U-N-S number (free, but it can take weeks, so start early). Organization accounts are not subject to the 12-tester closed-test rule for personal accounts.

16. **Accounts details (Phase 1, refining decisions 1 to 3).**
    - A partner code typed at sign-up is used when the email is confirmed, not at sign-up. Otherwise anyone holding a code could use it up with an unconfirmed (fake) sign-up. For the couple nothing changes: they cannot log in before confirming anyway.
    - A bad sign-up code never blocks registration. It is written to the audit log, and the person can enter a code later on their dashboard.
    - Invite codes look like `ABCD-EFGH` (8 characters, no I, O, 0 or 1: about 10^12 possibilities) and accept any case or spacing.
    - `is_admin()` is true for admins and super admins.
    - People can change only their own name, phone and language. The couple link and email change only through the database functions.

17. **Video hosting: unlisted YouTube** (2026-12-09, before Phase 2). Free, fast on Ethiopian networks, works on every phone, and progress is read from the YouTube player. The video ID is stored only in the gated `lesson_content` table. Known weakness: an approved student can copy and share the link. Switching to a private host later changes only that column and the player.

## 2026-12-10

18. **Instructor cards hide the linked account from visitors** (migration 0003). Signed-out visitors can read every instructor column except `user_id`. Signed-in users can still read it, because column rights are given per database role (all signed-in users share one), not per person. The ID gives no access to anything. Hiding it from students too would mean moving the link into a staff-only table; not worth it for now.

19. **Course access requests (Phase 3).**
    - **One request covers the couple.** When a linked student requests a course, a `pending` request is created for each partner (still one access row per person). If two people link after one of them requested or was approved, the partner who has no row for that course gets a `pending` request too. Partners with a staff role are skipped (staff already have access).
    - The admin can approve both partners in one action, approve only one, or reject.
    - **No expiry.** Access stays open until an admin revokes it. The brief's optional `expires_at` is left out.
    - **No re-requests.** After a rejection or revocation the student sees "Please contact Bete Dokimas"; only an admin can re-approve, from the history.
    - A course chosen on the register form becomes a request when the email is confirmed (same reason as the partner code in decision 16). A course that is not published is ignored and never blocks sign-up.
    - Students never write `course_access` directly: requests go through `request_course()` and decisions through `decide_access()` (admins only). Every request and decision is in the audit log.

20. **Lesson completion and exercises (Phase 4, 2026-12-10).**
    - **Answers after checking:** once a student submits a lesson's exercises, they see their wrong choices and the correct options, with the score. The answers come from the server only after submitting; before that they never reach the browser.
    - **Exercises:** answering every question once is enough to complete the lesson, whatever the score. Retries are unlimited.
    - **Assignment:** submitting it is enough to move on. A teacher may later ask for a revision; resubmitting does not lock anything.
    - **Video:** a lesson counts as watched at 90% of the video's length. Watched time grows only as fast as real time (skipping ahead does not count), so the player stays at normal speed.
    - **Each partner separately:** progress, exercises, assignments and completion belong to the logged-in person. A couple watching on one phone counts for that account only; the dashboard shows both partners side by side.
    - **Sequential courses:** a lesson opens once the previous published lesson is completed. Lessons already completed stay open.

21. **Teaching and oversight (Phase 5, 2026-12-10).**
    - **Admins too:** besides the course's teachers, admins and super admins can review assignments and reply to questions in every course. The student sees who reviewed or replied (the name is stored with the review or reply, because students cannot read staff profiles).
    - **Teachers see names only:** a teacher sees the names, progress, submissions and questions of the students in their own courses, never their email or phone. Admins see contact details. Names reach teachers through a database function limited to their courses.
    - **Deactivate staff** removes all of a person's roles and course assignments in one audited step. The account can still log in as an ordinary account. Giving roles back reverses it. Sign-in is not blocked.
    - **Emails to students** (both languages, reader's language first): when an assignment is reviewed (accepted, or revision asked, with the feedback), and when someone replies to their question. The server looks up the student's address with the Supabase secret key (server only), so the address never reaches the teacher's browser. Without the key, reviews and replies still work and the page says the email was not sent.

22. **Public site, contact and accounts (Phase 6, 2026-12-10).**
    - **Self-service account deletion:** a "Delete my account" button on the dashboard, behind a confirmation. Google Play requires it, in the app and through a web link (the privacy policy explains it and links to it).
      - It deletes the account and everything that belongs to it: profile, course requests, progress, exercise answers, submissions with their uploaded files, questions (with their replies) and notes.
      - The partner keeps their own account and progress; the couple link ends and they can invite again.
      - Staff accounts cannot delete themselves; the super admin deactivates them first.
      - The audit log keeps one "account deleted" entry, with no personal details.
    - **Contact:** the phone +251961008600 (also WhatsApp), betedokimas.com, and the Telegram, Instagram and TikTok links of the main website. No email address is shown; privacy requests go by phone.
    - **Age:** the terms and privacy policy state no minimum age.
23. **Public intro videos (2026-12-11).**
    - **Course pages:** each course can have an intro video from YouTube, shown at the top of its preview page under the title. One Amharic and one English video; the English page uses the Amharic one when no English one is set. Admins set them in the content studio.
    - **Landing page:** one general Bete Dokimas video (Amharic and English), set by the super admin only.
    - **Tap to play:** the page shows the video's thumbnail with a play button; the YouTube player loads only when tapped, so pages stay fast on cheap phones.
    - **Public on purpose:** anyone can watch these. They live in their own tables (`course_intro_videos`, `site_settings`), never in the outline tables. A course's intro video is visible exactly when the course is.
    - **Never a lesson video:** the database refuses an intro video that is also a lesson video, and the other way round, so a paid video cannot leak by mistake.

## Open

- Android package name: Phase 9.
