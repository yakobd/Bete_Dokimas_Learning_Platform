# Bete Dokimas Learning Platform: Project Brief for Claude Code

Read this whole file before doing anything. Do not write code until you have finished the first task at the end and I have replied.

## 1. Who I am and how I work

I am Jacob (Yakob Dereje), a software engineer and the technical lead for Bete Dokimas EOTC Wedding Planners in Addis Ababa.

- I work in VS Code with Claude Code on Windows, using Git Bash.
- Claude runs local commands (install, build, tests, commits). I run SQL in the Supabase SQL editor, dashboard tasks and VPS deployments myself. Give me step-by-step guides with exact commands and tell me what output to paste back. (Updated 2026-12-03, see docs/decisions.md.)
- I prefer careful, verified work over speed: inspect first, report what you find, wait for my go-ahead, then build in stages.
- Never claim something works unless you tested it. Say plainly what you could not test.
- Never commit or push unless I ask.
- Big product decisions are made in a separate planning chat. If you hit a decision that changes the design (data model, roles, access rules, hosting, anything costly to undo), stop and ask me instead of choosing silently.

The project folder is `~/Desktop/Bete Dokimas EOTC Wedding Planners/Bete_Dokimas_Learning_Platform`. The parent folder name contains spaces, so quote paths in every command.

## 2. About Bete Dokimas

Bete Dokimas EOTC Wedding Planners plans weddings that follow Ethiopian Orthodox Tewahedo customs and traditions. Phone +251961008600, website betedokimas.com. Content is bilingual, Amharic and English, and the faith and culture are central to everything we make. Amharic is a first-class language: Noto Sans Ethiopic, correct Ethiopian calendar dates, and layouts that work for Ge'ez script.

## 3. Projects already built (follow their patterns)

1. Portfolio and marketing site: https://betedokimas.com. Repo `github.com/yakobd/Bete_Dokimas_EOTC_Wedding_Planners` (private). Next.js 14 App Router, TypeScript, Tailwind, Framer Motion, Supabase, next-intl (EN/AM), admin CMS. Own Supabase project.
2. Couples wedding platform (client management system): https://couples.betedokimas.com. Repo `github.com/yakobd/Bete_Dokimas_Clients` (private). Multi-tenant, roles admin / coordinator / couple / guests (QR links, no login). Same stack, separate Supabase project.

Shared infrastructure: one Ubuntu 24.04 VPS (root@2.25.64.243) hosting several sites with PM2 (ports 3000 to 3004 in use), Nginx reverse proxy, Cloudflare DNS and proxying, Certbot SSL, Resend SMTP for auth emails (sender noreply@betedokimas.com). Node on the VPS is v20, with a planned upgrade to 22. Deploy routine: git pull, npm run build, pm2 restart.

If you cannot read those repos from here, ask me to paste the relevant files (package.json, folder tree, i18n setup, Supabase client helpers, an RLS migration).

## 4. Lessons from the previous projects (apply them)

- Row Level Security in Supabase is the main authorization layer. Enforce every rule in the database, never only by hiding UI.
- Test RLS with transactional SQL scripts: begin, impersonate the role and JWT claims, print a PASS/FAIL list, rollback. Cover anon, each role and admin. I run them in the Supabase SQL editor in Database mode.
- SECURITY DEFINER functions: set a fixed search_path, revoke EXECUTE from public and anon, grant only to authenticated, and write NULL-safe role checks (use IS DISTINCT FROM).
- INSERT with RETURNING must also pass the SELECT policy. When a policy is self-referential, generate ids client-side, insert, then select separately.
- Framer Motion whileInView with a viewport amount on a tall container never triggers on phones. Trigger per item with amount 0.
- Never run `next build` while `next dev` runs in the same folder.
- Mobile first. Check every screen at phone width (360 to 390px).
- Keep secrets out of the repo: `.env.local`, and service-role code only on the server.

## 5. Brand

- Primary navy `#20283B`, warm gold `#C3B59B`. Supporting: ivory `#FBF8F2`, cream `#fff8f3`, charcoal `#4a3b35`, soft blush and lavender for couple-facing accents.
- Fonts: Poppins for Latin, Noto Sans Ethiopic for Amharic. Self-host them through `next/font`.
- Logo: the crown-and-couple emblem on a navy background with the Amharic wordmark ቤተ ዶኪማስ and the tagline ኦርቶዶክሳዊ ሰርግ አጋፋሪ. Never recolor, stretch or crop it. I will add the logo files to a `brand/` folder, including an emblem-only version for app icons. Confirm the exact files with me before using them.
- Visual tone: warm, dignified, Ethiopian Orthodox heritage. Kaba-band borders, floral vine ornaments, ivory backgrounds with navy and gold accents.

## 6. The product

**Purpose.** The EOTC teaches engaged couples about marriage, today only in person. Couples ask us for online teaching and we just send YouTube links. This platform lets couples we approve study the courses assigned to them, as a website and an installable mobile app from one codebase.

**Content structure.** Course type (cards) → instructor (one card per teacher inside the type; each instructor's offering is one "course") → phases → lessons. Each lesson has a main YouTube video, notes, exercises, an assignment, a questions/doubts area, and a private "my notes" box. Planned course types under discussion with teachers (not final): ቅድመ ጋብቻ, ጊዜ ጋብቻ, ድኅረ ጋብቻ, የብቸኝነት ጊዜ, የእጮኝነት ጊዜ, የፍቅር ግንኙነት ጊዜ, ምንኩስና. Each is roughly 6 to 12 hours. Teachers review and choose modules, then Bete Dokimas records and uploads the lessons.

**Access.** Anyone sees the landing page and course preview pages (description, instructor, outline titles only). Couples register and request a course. They cannot open any lesson until an admin approves that specific course for them. Then they get a dashboard of their approved courses.

**Roles.**
1. Couple (student): landing, previews, registration, learning once approved.
2. Teacher: sees all activity inside their own courses only (progress, assignments, questions), reviews assignments and answers questions.
3. Admin: uploads and edits content, approves or revokes access, monitors all progress. Cannot change roles.
4. Super Admin: everything, including managing admins and teachers, plus the audit log.

**Out of scope for now:** payments (access is approved manually), shared login with the couples platform (design so it is possible later, do not build it).

## 7. The prototype (`docs/prototype/bete-dokimas-learning-prototype.html`)

This folder contains a clickable single-file prototype I approved as the reference for the user flow, screens and tone. Open it in a browser and use the purple Prototype button to switch roles and walk the 8-step flow. Treat it as the source of truth for:

- the screens and their order: landing, course types, instructor cards, course preview, register (with partner invite code), login, couple dashboard with pending-approval timeline and couple card, course outline, lesson page (player, completion requirements, tabs for notes / exercises / assignment / questions / my notes, outline sidebar), admin overview, access requests grouped by couple with "approve both", decided history with revoke, content tree with add-lesson form, student progress, teacher dashboard (progress, review, questions), super admin staff and roles, audit log
- the Amharic and English UI wording (reuse its i18n strings as a starting point)
- the visual language (kaba band, vine ornament, cards, badges, colors)
- the Ethiopian calendar converter (`toEth`), which I verified against known dates; port it into a tested utility

Its data, people and lesson text are invented samples. Its video player is a simulation of the YouTube IFrame API. Do not copy its single-file structure, inline handlers or in-memory state into the real app.

## 8. Working decisions (defaults, confirm with me before the stage that depends on them)

These are the recommended defaults from planning. Some are still open; treat them as current unless I say otherwise.

1. Accounts: one login per partner, linked into a couple with an invite code. Progress is tracked per person. Approving a couple can grant both partners in one action, but access rows are per user.
2. Approval and teacher scope are per course (one instructor's offering inside a type).
3. Videos: unlisted YouTube embeds. The video ID lives in an access-gated table. (Open: whether a private host with signed URLs is needed instead.)
4. Lesson order: per-course setting, sequential by default.
5. Lesson complete when: video watched to at least 90% (monotonic, skipping ahead does not count), required exercises attempted, assignment submitted if the lesson has one. Assignment review status does not block the next lesson.
6. Teachers read, review and reply in their own courses only; admins edit content.
7. Sign-up: email and password via Supabase Auth with Resend SMTP; phone stored as a required contact field. Emails on approval and on assignment feedback.
8. Subdomain: `learn.betedokimas.com` (open). Port: the next free one after checking `pm2 ls` and `ss -tlnp` on the VPS.
9. Mobile: installable PWA first, then an Android Trusted Web Activity for the Play Store. iOS uses Add to Home Screen for now.

## 9. Architecture plan

**Stack.** Next.js App Router + TypeScript + Tailwind + Framer Motion + next-intl (Amharic default locale, English second), Supabase (Auth, Postgres with RLS, Storage). Match the conventions of the two existing repos. Pin the Next.js version in Stage 0 after checking Node on the VPS.

**Main tables.** `profiles`, `couples` (with `invite_code` and a nullable `clients_ref` for linking to the couples platform later), `user_roles` (admin / teacher / super_admin; students have no row; only super admin writes it), `course_types`, `instructors` (nullable `user_id` to a teacher account), `courses`, `course_teachers`, `phases`, `lessons` (public outline), `lesson_content` (video id, notes, attachments; access-gated), `exercises`, `exercise_keys` (answers, never readable by students; grading in a `submit_exercise()` RPC), `exercise_attempts`, `assignments`, `assignment_submissions`, `lesson_questions`, `question_replies`, `course_access` (pending / approved / rejected / revoked, decided_by, decided_at, optional expires_at), `lesson_progress` (max_position, video_duration, completed_at, last_seen_at), `student_notes`, `audit_log`. Bilingual fields as `_am` / `_en` column pairs.

**RLS.** Helper functions `is_super_admin()`, `is_admin()`, `teaches(course_id)`, `has_access(course_id)`. Anon reads only published outline tables. Students read gated content where `has_access` and only their own progress, attempts, submissions, notes and requests (plus their partner's questions). Teachers read everything inside courses they teach. Admins have full content and approval rights but cannot touch `user_roles`. Triggers guard status columns: students can only create `pending` requests and cannot accept their own submissions. Progress goes through a `record_progress()` RPC that only increases `max_position` and caps it at the duration.

**Storage.** `public-media` (covers, instructor photos), private `lesson-files` (readable when `has_access`), private `submissions` at `{course_id}/{user_id}/{assignment_id}/…` with signed URLs and size and type limits.

## 10. Staged build plan

> Superseded on 2026-12-03 by docs/PLAN.md (phases 0 to 9). Kept here for reference only.

0. Inspect and set up: read conventions from the two repos, scaffold, Supabase project, env template, fonts, i18n skeleton.
1. Auth and roles: profiles, couples, user_roles, helpers, register / login / reset, couple invite link, role-based route groups. RLS test script 1.
2. Content model and admin CMS: all content tables, uploads, ordering, publish toggle.
3. Access approval: request flow, admin queue, approve / reject / revoke, expiry, emails. RLS test script 2.
4. Learning experience: dashboard, lesson page, YouTube IFrame API progress, exercises, assignments, questions, my notes, sequential unlocking.
5. Teacher, admin and super admin views, audit log. RLS test script 3 (teacher A cannot see teacher B).
6. Landing and course preview pages, SEO and share images.
7. PWA and Android TWA.
8. Deployment on the VPS: PM2, Nginx, Cloudflare, Certbot.

Each stage ends with a short report: what changed, SQL I need to run, exact commands, what you tested, what you could not test, and what I should check on my phone.

## 11. Your first task (no code yet)

1. Open the prototype and confirm in a few lines that you understand the flow and the four roles.
2. List what you need from me to start Stage 0 (repo access or pasted files, logo files, Supabase project, VPS command output).
3. Give me the exact commands to run on the VPS to check ports, Node version and Nginx sites.
4. Propose the folder structure and the contents of a `CLAUDE.md` that captures the rules in this brief for future sessions.
5. List any decision from section 8 you think must be settled before Stage 1.

Then wait for my reply.
