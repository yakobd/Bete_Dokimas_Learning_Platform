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

## Open

- Google Play account type (personal or organization): Jacob has no Play account yet. Needed by Phase 9; start early.
- Video hosting (unlisted YouTube or a private host): before Phase 2.
- Can admins review assignments and answer questions: Phase 5.
- Do students see the correct options after "Check answers": Phase 4.
- Android package name: Phase 9.
