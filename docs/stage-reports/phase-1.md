# Phase 1 report: Accounts, roles and couples

Status: **built and partly tested with real accounts.** Registration, email confirmation and the super admin bootstrap work on the real project. The couple-linking and staff tests are postponed at Jacob's request (see "Tests still to do").

## What changed

- **Database** (`supabase/migrations/0001_accounts.sql`):
  - Tables `profiles`, `couples`, `user_roles`, `audit_log`, all with Row Level Security.
  - Helpers `is_super_admin()`, `is_admin()`, `my_couple_id()`, `partner_id()`.
  - Sign-up trigger: creates the profile from the register form. A partner code typed at sign-up is used when the email is confirmed (decision 16).
  - RPCs: `create_invite_code()`, `join_couple(code)`, `set_role(user, role, grant)`.
  - Rules in the database: roles only from `user_roles`; only a super admin changes roles, never their own, and every change is logged; at most two people per couple; single-use invite codes; people edit only their own name, phone and language.
- **Verify script** (`supabase/tests/verify_0001_accounts.sql`): 47 checks across visitor, student, partner, unrelated student, teacher, admin and super admin.
- **Bootstrap script** (`supabase/scripts/bootstrap_super_admin.sql`): makes the first super admin; refuses once one exists.
- **Local SQL tests**: `npm run test:sql` runs every migration twice (to prove it can be re-run) and every verify script on an in-memory Postgres (PGlite) with a small Supabase stand-in (`supabase/local/supabase-stub.sql`).
- **Email templates** (`supabase/email-templates/`): confirm sign-up, staff invite, reset password. One bilingual email each, Amharic first, with an Amharic and an English button.
- **Pages** (all in Amharic and English):
  - `/register`, `/login`, `/forgot-password`.
  - `/auth/confirm`: where every email link lands. Outside `/am` and `/en`; the language comes from the link. The one-time code is used only when the person presses the button (email scanners open links first).
  - `/me`: welcome, "my courses" (empty until Phase 3), and the couple card: create and share an invite code, join with a partner's code, the partner's name, and the wedding date (shown as an Ethiopian date).
  - `/teacher` and `/admin`: guarded start pages; their content arrives in later phases.
  - `/super/staff`: list of staff with a checkbox per role, and "add staff member".
- **Header**: navigation for each role, the signed-in person's initial, name and role, and Log out; Log in and Register for visitors.
- **Strings**: 65 new strings in each language (forms, errors, email-link pages, couple card, staff).

## SQL that was run (in order)

1. `supabase/migrations/0001_accounts.sql`: Success.
2. `supabase/tests/verify_0001_accounts.sql`: **47 of 47 PASS** on the real project.
3. `supabase/scripts/bootstrap_super_admin.sql`: Jacob's account is super admin.

## Supabase settings Jacob made

- Site URL `http://localhost:3030`, redirect URL `http://localhost:3030/**`.
- Email provider on, email confirmation on, secure email change on, minimum password length 8, email link valid 24 hours.
- Custom SMTP through Resend (`noreply@betedokimas.com`, new key `supabase-auth-learn`), 30 emails per hour.
- The three email templates and subjects.

## Commands

- `npm run test`: 76 unit tests (calendar, dates, YouTube links, message files, and the new auth helpers: roles, "next" link safety, form checks, error messages).
- `npm run test:sql`: migration twice, then the verify script (47 PASS).
- `npm run typecheck`, `npm run lint`: clean.
- `npm run build`: production build passes; checked with `npm run start`.

## What was tested

- **SQL**: 47/47 on the real project and locally. Six deliberate breaks of the migration (for example a role check that trusts user_metadata, or no couple size limit) were each caught by the verify script.
- **Bootstrap script** (locally): unknown email, unconfirmed account, mixed-case email, and a second run are all handled.
- **Real account, by Jacob**: register → confirmation email arrived → confirm page → logged in on `/me` → bootstrap → super admin header.
- **In Edge (automated)**:
  - Opening an email link makes no call to Supabase; the code is used only on the button press; a bad code shows "This link no longer works".
  - The register form catches every mistake (name, email, phone, short password, bad code) before sending anything; a shared `?code=` link fills in the partner code.
  - A wrong password shows the Amharic error; a hostile `?next=//evil.example` is ignored.
  - No sideways scrolling at 360 and 390 px on register (both languages), login, forgot password, `/me`, and the email-link page in all three states.
- **Production server**: `/` → `/am`; every page in the right language; noindex everywhere; the dev page is hidden; role pages ask visitors to log in.

## What was NOT tested

- **Couple linking with real accounts** (postponed): invite code, share, joining at sign-up and from the dashboard, wedding date.
- **Staff page as super admin** (postponed): giving and removing roles, the "add staff member" form.
- **Inviting a brand-new staff member by email**: needs `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`, which is empty on purpose. Until it is added, the page says to ask the person to register first (then give them the role).
- **Password reset and log out** with a real account.
- **The staff invite email** and the **reset email** in a real inbox (only the confirmation email was seen).
- Real phones, iPhone Safari (Phase 7, decision 12).

## Tests still to do (step by step, when ready)

Use Gmail aliases for test accounts: `name+bride@gmail.com` and `name+groom@gmail.com` reach your own inbox but count as separate accounts.

1. **Couple, linked at sign-up**
   1. Log out (top right, **ይውጡ**).
   2. Normal window: register `+bride`, confirm, open your page. In the couple card **ጥንዶች**, press **የግብዣ ኮድ ፍጠር**. Copy the code with **ቅዳ**.
   3. Open an **incognito** window (Ctrl+Shift+N). Go to `http://localhost:3030/am/register`, register `+groom` and paste the code into **የእጮኛዎ ግብዣ ኮድ**.
   4. In the confirmation email, **right-click** the navy button → **Copy link address**, and paste it into the incognito window (so the normal window stays logged in as the bride). Press the gold button, then **ወደ ገጼ ሂድ**.
   5. Expected: the groom's card shows both first names. Reload the bride's page: it shows both names too, and the code is gone.
   6. On either side, add a wedding date: it shows as an Ethiopian date on both.
2. **Couple, linked from the dashboard**: same as above, but register the second person without a code, then paste the code into **የእጮኛዎ ኮድ አለዎት?** on their page and press **አገናኝ**.
3. **Wrong codes**: try a used code, and your own code. Expected: a clear red message.
4. **Staff**: log in as yourself → **ሠራተኞች** → add the `+bride` email as **መምህር** (teacher). Expected: "Role given to an existing account" and a new row. Log in as `+bride` in incognito: the header shows the teacher page. Then untick the role on the staff page.
5. **Password reset**: log out → **ይግቡ** → **የይለፍ ቃል ረሱ?** → enter an address → open the email → button → choose a new password → you land on your page.

## What to check in Chrome

- `http://localhost:3030/am/register` and `/en/register`: the form, the errors when you press the button with empty fields.
- `http://localhost:3030/am/login`: wrong password message.
- Phone view (F12, then Ctrl+Shift+M, width 360 and 390): nothing cut off or scrolling sideways.
- The Amharic of the new strings (`src/messages/am.json`, sections `auth`, `couple`, `super`) and of the three emails.
