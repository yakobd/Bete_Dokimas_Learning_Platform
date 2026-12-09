# Phase 1: your setup tasks

Do these in order. Part A can be done now. Parts B to D can be done now too. Part E waits until Claude says the register page is ready.

Supabase menu names change from time to time; if a name differs slightly, look for the closest match.

---

## A. Run the accounts SQL (5 minutes)

1. Open the Supabase project → **SQL Editor** → **New query**.
2. Open `supabase/migrations/0001_accounts.sql` in VS Code, select everything (Ctrl+A), copy, paste into the editor, and press **Run**.
   - Expected: `Success. No rows returned`.
3. New query again. Paste all of `supabase/tests/verify_0001_accounts.sql` and press **Run**.
   - Expected: a table of about 47 rows, every one saying **PASS**.
   - Nothing is saved: the script undoes itself at the end.
4. **Paste back to Claude:** either "all PASS, N rows", or a copy of every row that says FAIL, with its detail column.

If step 2 or 3 shows a red error instead, paste the whole error message.

---

## B. Auth URLs and email settings (5 minutes)

1. **Authentication → URL Configuration**
   - **Site URL:** `http://localhost:3030`
   - **Redirect URLs:** add `http://localhost:3030/**`
   - Save.
   (In Phase 7 both change to `https://learn.betedokimas.com`.)
2. **Authentication → Sign In / Providers → Email**
   - **Enable Email provider:** on.
   - **Confirm email:** on (it already is).
   - **Secure email change:** on.
   - **Minimum password length:** `8`.
   - **Email OTP Expiration:** `86400` (24 hours, so a couple who opens the email the next morning can still confirm).
   - Save.

---

## C. Sending email through Resend (15 to 30 minutes, plus DNS wait)

Supabase's built-in email only sends to your own team's addresses and only a few per hour, so registration by real couples needs our own sender. We use Resend (free: 3,000 emails a month, 100 a day).

If you already have a Resend account with `betedokimas.com` verified, skip to step 6.

1. Create an account at resend.com (free plan).
2. **Domains → Add domain** → `betedokimas.com`. Region: the default is fine.
3. Resend shows a few DNS records (a DKIM `TXT`, and an `MX` and a `TXT` on the `send` subdomain).
4. In **Cloudflare → betedokimas.com → DNS → Records**, add each one exactly as shown. Proxy status: **DNS only** (grey cloud).
   These sit on `resend._domainkey` and `send`, so they do not touch your existing website or email.
5. Back in Resend, press **Verify**. It can take from a few minutes to a few hours. Wait until it says **Verified**.
6. **API Keys → Create API key**: name `supabase-auth-learn`, permission **Sending access**, domain `betedokimas.com`. Copy the key.
   This is a secret: paste it only into Supabase in the next step, never into chat.
7. In Supabase: **Authentication → Emails → SMTP Settings** → enable **Custom SMTP**:
   - **Sender email:** `noreply@betedokimas.com`
   - **Sender name:** `Bete Dokimas`
   - **Host:** `smtp.resend.com`
   - **Port:** `465`
   - **Username:** `resend`
   - **Password:** the API key from step 6
   - Save.
8. **Authentication → Rate Limits** → **Rate limit for sending emails:** `30` per hour. Save.

**Paste back to Claude:** "Resend verified, SMTP saved" (no keys).

---

## D. Email templates (10 minutes)

Follow `supabase/email-templates/README.md`: three templates (Confirm signup, Invite user, Reset Password), each with its subject line and the whole HTML file pasted into the body.

**Paste back to Claude:** "templates pasted".

---

## E. After Claude says the pages are ready

1. Register your own account at `http://localhost:3030/am/register` and confirm it from the email.
2. Open `supabase/scripts/bootstrap_super_admin.sql`, put your email between the quotes on the `v_email constant text` line, and run it in the SQL editor.
   - Expected: one row with your email and `super_admin`.
3. Test in two Chrome windows (a normal one and an incognito one), as described in the Phase 1 report.
