# Phase 6 report: Public site, SEO and polish

Status: **built; the database rules are tested on the real project.** The verify script for `0007` passes 15 of 15 checks on Supabase (2026-12-11). **Postponed by Jacob to the end of the build:** the review of the texts (landing, privacy policy, terms) and the account deletion test in Chrome (step C3 below). The Phase 5 browser test (sections C and D of the Phase 5 report) is also still postponed. All of these must be done before the Phase 7 deploy.

## What changed

- **Decision 22** (`docs/decisions.md`):
  - students delete their own account from a button; staff cannot delete their own account; the super admin deactivates them first;
  - contact by phone only: +251961008600, also on WhatsApp; no email address is published;
  - Telegram, Instagram and TikTok links taken from the main website (it has no Facebook page);
  - no minimum age stated.
- **Account deletion:**
  - **migration `0007_account_deletion.sql`**: `delete_own_account()`. It deletes only the caller, refuses staff, removes the account and everything it owns (profile, course access, progress, answers, submissions, questions, notes), removes the couple if nobody is left in it, and writes one audit entry ("account deleted") with no name or email. The partner keeps their account, access and progress;
  - **verify script `verify_0007_account_deletion.sql`**: 15 checks;
  - **page `/delete-account`**: explains what is removed; visitors get a login link that comes back to the page; staff get a note instead of the button; students get "Delete my account" with a confirmation step. The uploaded files are removed from storage first, then the account. A link to it sits under the couple card on `/me` and in the footer. Google Play needs this page.
- **Final landing page** (`/am`, `/en`), from the prototype:
  - hero with Browse courses and Register (or "Go to my page" when signed in);
  - how it works, the course types, what you get, the verse, the FAQ (tap to open);
  - contact: phone, WhatsApp, betedokimas.com, Telegram, Instagram, TikTok.
- **Footer** on every page: privacy, terms and delete-account links, and round social icons.
- **SEO:**
  - every public page has a title, description, canonical address and language links (am, en, and am as the default);
  - `/sitemap.xml` lists the public pages and every published course type and course, in both languages, refreshed hourly;
  - `/robots.txt` and the page tags say "do not index" until `ALLOW_INDEXING=true` is set (Phase 7, at launch). **The setting is read when the app is built**, so on the VPS set it before `npm run build`;
  - share images (1200 × 630, navy with the logo) for the site, each course type and each course, with the Amharic drawn in Noto Sans Ethiopic.
- **Privacy policy and terms** (`/privacy`, `/terms`) in both languages, with the "last updated" date. The register form now says "By registering you agree to the Terms and the Privacy policy". The long legal texts are not sent to the browser on other pages.
- **Quality pass:**
  - a loading spinner while signed-in pages load on slow networks;
  - a friendly error page with "Try again" and a way home, in both languages, instead of a blank or technical page;
  - accessibility fixes from Lighthouse:
    - a darker gold (`gold-text`, #76663f) for small gold text, which was too faint to read for people with weaker eyesight. Same hue; icons and lines keep the brand gold;
    - the language button's spoken name now includes its visible text;
    - the course type cards use the right heading level on the catalogue page;
  - the hero logo is fetched first;
  - the landing's scroll-in animation was removed: it hid the content until the page's scripts had loaded, which on slow phones meant a blank page for seconds.
- **`docs/REGRESSION_TEST_PLAN.md`**: a click-through checklist for every role (visitor, student and couple, admin, teacher, super admin), account deletion, emails, language and phones, and the launch steps.

## SQL that was run (in order)

1. `supabase/migrations/0007_account_deletion.sql`: Success.
2. `supabase/tests/verify_0007_account_deletion.sql`: **15 of 15 PASS** on the real project.

## Commands

- `npm run test`: 127 unit tests pass, including the check that Amharic and English have the same keys.
- `npm run test:sql`: all seven migrations run twice, then the seven verify scripts (47 + 59 + 11 + 37 + 65 + 39 + 15), all PASS.
- Mutation test of the 0007 verify script: 7 deliberate breaks of 0007, all 7 caught.
- Type check and lint: clean.
- `npm run build`: passes (see "Production build").

## What was tested

- **Pages** (all return 200 in both languages): landing, courses, a course page, privacy, terms, delete-account, register, `/sitemap.xml`, `/robots.txt`. Unknown pages return a real 404 in the right language.
- **Screenshots at 360, 390 and 1280 px** of the landing, catalogue, a course page, privacy, terms, delete-account and the 404 page: no sideways overflow, and the Ge'ez text is not clipped. The Ethiopian date on the legal pages shows as ታኅሣሥ 1፣ 2019 ዓ.ም.
- **The error page:** a test page that fails on purpose showed "Something went wrong" and "Try again". The test page was then deleted.
- **SEO:** a course page has the "do not index" tag, its canonical address, the am/en language links and its share image. Telegram, WhatsApp, Facebook and search engines receive these in the page head.
- **Share images:** the site image in Amharic and a course image in English with the Amharic subtitle render correctly.
- **Lighthouse (mobile) on the production build**, after the fixes:

  | Page | Performance | Accessibility | Best practices | SEO |
  |---|---|---|---|---|
  | `/am` | 54 | 100 | 100 | 69 |
  | `/am/courses` | 75 | 100 | 100 | 69 |
  | `/am/courses/<course>` | 61 | 100 | 100 | 58 |
  | `/am/privacy` | 66 | 100 | 100 | 69 |

  - **SEO** is below 100 only because of the "do not index" switch, which is on purpose until launch. On the course page Lighthouse also misses the description: since Next.js no longer recognises its browser as Lighthouse, it sends that part after the first screen. Real link previews and search engines get it in the page head (checked).
  - **Performance** is held down by this computer. Lighthouse measured its speed at 650–800, where a normal desktop scores 1,500–2,500, and then slows it 4× more to imitate a phone. So these numbers are worse than what a real mid-range phone would see. No layout jumps (CLS 0) and the first text shows in about 1.4 s. The rest is mostly React starting up in the browser. I will run Lighthouse again on the live server in Phase 7.

## What was NOT tested

- **Deleting an account in a browser** (postponed, step C3): the files removed from storage, the partner unaffected. The database side is covered by the verify script on the real project.
- **Signed-in pages** in this phase: the loading spinner and error page inside the signed-in area, the delete button, and the couple card link. (The Phase 5 browser test is also still open.)
- **Lighthouse on signed-in pages**, and on a real phone or the live server.
- **A screen reader** (TalkBack, VoiceOver). Only Lighthouse's automatic accessibility checks were run.
- **Share previews in Telegram and WhatsApp** themselves: they need a public address, so Phase 7.
- **The texts**: the privacy policy and terms are plain-language drafts, not reviewed by a lawyer.
- iPhone Safari and real phones (Phase 7).

## Production build

`npm run build` passes (Next.js 16.5.1, 44 pages). A scan of the browser files found neither the Supabase secret key, nor the Resend key, nor the privacy and terms texts.

## Jacob's tasks

**A. ✅ Run the migration** (done: 15 of 15 PASS) (Supabase → your project → **SQL Editor** in the left sidebar)
1. **New query**. In VS Code, open `supabase/migrations/0007_account_deletion.sql`, press Ctrl+A, Ctrl+C, paste it into the editor, then press **Run**. Expect "Success. No rows returned".
2. **New query** again. Do the same with `supabase/tests/verify_0007_account_deletion.sql`, then **Run**. Expect a table of **15 rows, all PASS**. Paste the table back.

**B. ⏳ Review the texts** (postponed to the end of the build) (ideally with the teachers)
- The landing page: http://localhost:3030/am, then the **EN** button.
- http://localhost:3030/am/privacy and http://localhost:3030/am/terms, and the English versions.
- Send any changes as plain text (which section, old text, new text). Then confirm that the privacy policy is approved.

**C. Check in Chrome phone view** (F12, then Ctrl+Shift+M, width 360 and then 390)
1. http://localhost:3030/am: the hero, FAQ (tap a question), and the contact section. Tap the phone and WhatsApp links, and each round icon in the footer.
2. The footer links: privacy, terms, delete account.
3. http://localhost:3030/am/register: the "you agree" line above the button; both links open in a new tab.
4. Account deletion, after step A:
   1. In an incognito window (Ctrl+Shift+N), register a throwaway student with a Gmail `+` address (for example `yourname+delete@gmail.com`) and confirm it from the email.
   2. As super admin, approve one course for it. As the throwaway student, open a lesson and upload an assignment file.
   3. As the throwaway student: **My courses** page → the "Delete my account" link under the couple card → **Delete my account** → confirm. You should land on the home page, signed out, with a message.
   4. Logging in with that account must now fail.
   5. In Supabase → **Storage** → `submissions`: the student's folder must be gone.
   6. As super admin: **Audit log** → filter "Accounts and couples": one "account deleted" entry.

**D. Still open from Phase 5:** sections C and D of `docs/stage-reports/phase-5.md` (the teacher review and reply loop). They must be done before the Phase 7 deploy.

## Before launch (Phase 7)

- On the VPS, set `ALLOW_INDEXING=true` in the environment file **before** building.
- Run Lighthouse again on the live site.
- Run `docs/REGRESSION_TEST_PLAN.md` on real phones.

## Added after the push: intro videos (decision 23, 2026-12-11)

Jacob asked for a YouTube video on each course preview page, to catch attention.

### What changed

- **Decision 23:** each course can have a public intro video, Amharic and English (the English page uses the Amharic one if no English one is set), at the top of the course page under the title. The home page gets one general video, set by the super admin only. Videos load only when tapped.
- **Migration `0008_intro_videos.sql`:**
  - `course_intro_videos`: one row per course. Visible exactly when the course is visible (drafts only to admins and the course's teachers); only admins write it;
  - `site_settings`: one row with the home page video. Everyone reads it; only the super admin changes it; nobody adds or removes the row;
  - a video can never be both public and paid: the database refuses an intro video that is a lesson video, and a lesson video that is an intro video;
  - every change writes an audit row ("content" in the audit log filters).
  - The public course tables still hold no video at all (the existing Phase 2 safety check still passes).
- **Verify script `verify_0008_intro_videos.sql`:** 29 checks, covering visitor, student, partner, unrelated student, the draft course's teacher, another teacher, admin and super admin, the rules and the audit log.
- **Course page:** the video sits under the title and course facts. Only YouTube's thumbnail and a gold play button load; the player loads when tapped and starts at once.
- **Home page:** a "Get to know us" section with the video, under the hero, only when one is set.
- **Content studio:**
  - each course's page has an "Intro video (public)" card: Amharic and English links, with the video shown so you can check it. Clearing both removes the video;
  - the content page has a "Home page video (public)" card, for the super admin only.
- **Easier to find (2026-12-13):** each course row in the content studio has an intro video button and an Edit button, and admins see "Add intro video" on a course page that has no video yet. The row layout was checked at 360, 390 and 1280 px with sample data; the signed-in pages themselves were not tested, and the production build was not run again after this change.
- **Fix:** the audit log's "Accounts and couples" filter now includes the "account deleted" entries from Phase 6. Before, they appeared only under "All".

### SQL that was run (in order)

1. `supabase/migrations/0008_intro_videos.sql`: run.
2. `supabase/tests/verify_0008_intro_videos.sql`: **29 of 29 PASS** on the real project (2026-12-13).

### Tested

- `npm run test:sql`: all eight migrations run twice; all eight verify scripts pass (0008: 29 of 29).
- Mutation test of the 0008 verify script: 14 deliberate breaks (drafts' videos visible, students or admins allowed to write what they may not, the role read from `user_metadata`, no format check, a lesson video allowed as an intro and the other way round, no audit, RLS off, visitors allowed to write). All 14 caught.
- Unit tests (127), type check and lint pass. The production build passes and the browser files hold no secrets.
- Before the migration is run, the home page, course pages and studio still load (they show no video).
- In Edge at 360 px (on the hidden design page, with a public sample video): the thumbnail, play button and Amharic label show; no request goes to YouTube before the tap; tapping loads the player with the right video.

### Not tested

- Saving videos in the studio, and the videos on the real course and home pages (steps 3 and 4 below).
- Playback on real phones (Phase 7).
- The refusal messages in the studio (the database side is covered by the verify script).

### Jacob's steps

1. ✅ **Supabase → SQL Editor → New query:** paste `supabase/migrations/0008_intro_videos.sql` (in VS Code, Ctrl+A, Ctrl+C), then **Run**. Expect "Success. No rows returned".
2. ✅ **New query:** the same with `supabase/tests/verify_0008_intro_videos.sql`, then **Run**. Expect **29 rows, all PASS**. Paste the table back.
3. **Set a course video:** http://localhost:3030/am/admin/content → open a course → the "Intro video (public)" card on the right, under the cover image → paste a YouTube link (public or unlisted, **not** a lesson video) → **Save**. Open the course's public page (the "Public page" button): the video shows under the title; tap it to play. Check the English page too.
4. **Set the home page video** (as super admin): http://localhost:3030/am/admin/content → the "Home page video (public)" card at the top → paste a link → **Save** → open http://localhost:3030/am.
