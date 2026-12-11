# CLAUDE.md: Bete Dokimas Learning Platform

- Build plan (phases and steps): docs/PLAN.md. Work one phase at a time, in order.
- Settled decisions: docs/decisions.md. These win over PROJECT_BRIEF.md where they differ.
- Product brief: PROJECT_BRIEF.md.
- Reference for screens, flow, wording and look: docs/prototype/bete-dokimas-learning-prototype.html.
  Never copy its single-file structure, inline handlers, in-memory state or sample data.

## How we work
- Claude writes the code, SQL, tests and docs, and runs local commands (install, dev, build, lint, tests, screenshots).
- Jacob does dashboards (Supabase, Cloudflare, Resend, Google Play), runs SQL in the Supabase SQL editor, runs commands on the VPS and tests in Chrome (real phones from Phase 7).
  For each of his tasks, give a numbered step-by-step guide with exact commands, and say what output to paste back.
- Secrets never pass through chat or the repo: service-role key, Resend key, DB password, Android keystore. Jacob puts them in `.env.local` or on the VPS.
- Stop and ask before anything that changes the data model, roles, access rules or hosting, or is costly to undo. Record the answer in docs/decisions.md.
- Never say something works unless it was tested. Always list what was not tested.
- The project path contains spaces: quote every path.
- Never run `next build` while `next dev` runs in this folder.
- End each phase with docs/stage-reports/phase-N.md: what changed, SQL to run (in order), commands, what was tested, what was not, what to check in the browser.

## Git
- Branch `main` only. Commit after each step. Push only at the end of a phase, after Jacob's OK.
- Plain commit messages. NEVER add `Co-Authored-By: Claude` or "Generated with Claude Code" lines to commits or PRs.
- Never commit `.env*.local`, keys, keystores (`*.jks`, `*.keystore`) or `.claude/`.

## Stack
- Next.js App Router, version pinned in package.json (do not upgrade without asking).
- TypeScript strict, Tailwind, Framer Motion.
- next-intl: `am` default, `en` second, `localePrefix: "always"`. Auth callback and reset routes sit outside `[locale]`.
- Supabase: Auth, Postgres + RLS, Storage.
- Follow the patterns of the two existing Bete Dokimas repos (Bete_Dokimas_EOTC_Wedding_Planners and Bete_Dokimas_Clients):
  - `@supabase/ssr` clients.
  - `getUser()`, never `getSession()`, for access decisions.
  - Browser client with `detectSessionInUrl: false`, and auth codes exchanged only on a real button click (email scanners pre-open links).
  - Literal `process.env.NEXT_PUBLIC_*` reads.
  - Service-role client only in server-only modules.

## Security rules
- RLS is the authorization layer. Every rule is enforced in the database; hiding UI is cosmetic.
- Roles come only from the `user_roles` table. NEVER read roles or tenancy from `user_metadata` (users can edit it themselves).
- Every new table enables RLS in the same migration.
- Helpers: `is_super_admin()`, `is_admin()`, `teaches(course_id)`, `has_access(course_id)`.
- SECURITY DEFINER functions:
  - fixed `search_path`;
  - schema-qualified names;
  - revoke EXECUTE from public and anon, grant to authenticated only;
  - NULL-safe checks with `IS DISTINCT FROM`.
- INSERT ... RETURNING must pass the SELECT policy. For self-referential policies, generate the id on the client, insert, then select separately.
- Only `super_admin` writes `user_roles`. Nobody changes their own role.
- Students:
  - create `course_access` only as `pending`;
  - never set their own submission status;
  - write progress only through `record_progress()` (only increases, capped at duration, no faster than real time).
- Exercise keys live in `exercise_keys` and never reach the browser; grading happens in `submit_exercise()`.
- Lesson video IDs live only in `lesson_content` (gated), never in outline tables or previews.
  Public intro videos (decision 23) live only in `course_intro_videos` and `site_settings`; the database refuses a video that is both.
- Every migration gets a verify script in `supabase/tests/`:
  - `begin`, then impersonate each role with JWT claims, print a PASS/FAIL table, then `rollback`;
  - cover anon, student, partner, unrelated student, teacher (own course and another teacher's course), admin and super_admin.

## Database conventions
- Numbered, re-runnable migrations in `supabase/migrations/` (0001_..., 0002_...). Never edit one Jacob has run; add a new one.
- Bilingual text as `_am` / `_en` column pairs.
- `timestamptz` in UTC; calendar-only values (wedding date) as `date`.
- Approvals, revocations, role changes, publishing and content changes write `audit_log` rows.

## Language, dates, UI
- Amharic is first-class and the default. No hard-coded UI text; strings live in the message files. Both languages stay complete.
- Fonts via `next/font`: Noto Sans Ethiopic and Poppins. Check Ge'ez text in every layout (it is taller and wraps differently).
- Ethiopian dates only through the tested calendar utility, converted in Africa/Addis_Ababa time.
  Amharic shows the Ethiopian date; English shows Gregorian · Ethiopian.
- Mobile first: check every screen at 360 and 390 px wide.
- Brand:
  - navy #20283B, gold #C3B59B, ivory #FBF8F2, cream #fff8f3, charcoal #4a3b35;
  - blush and lavender for couple-facing accents;
  - kaba band, vine ornament, cards and badges as in the prototype.
- Logo: only files in `brand/` that Jacob has confirmed. Never recolor, stretch or crop.
- Framer Motion `whileInView`: trigger per item with viewport amount 0, never on a tall container.

## Deployment
- Ubuntu 24.04 VPS: PM2, Nginx, Cloudflare (proxied), Certbot. Node 20 on the VPS (upgrade to 22 planned).
- Deploy once, in Phase 7 (see docs/decisions.md #11). Before that, test locally; Jacob tests in Chrome phone view at http://localhost:3030 (decision #12). Real phones from Phase 7.
- Keep the app compatible with Node 20 at all times, and end every phase with a production build check.
- Port and PM2 name: see docs/DEPLOY.md (set in Phase 7).
- Jacob runs deploys with the routine in docs/DEPLOY.md.
