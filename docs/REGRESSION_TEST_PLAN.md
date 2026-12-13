# Bete Dokimas Learning Platform: Regression Test Plan

A manual click-through checklist for the whole platform: visitors, students and couples, teachers, admins and the super admin, plus the things that cut across every role (access rules, language, dates, phones). Work through it in order: later sections use the accounts and data that earlier sections create.

**How to use this:** tick items as you go (`- [ ]` → `- [x]`). Nothing here runs by itself. It is a checklist for a person using the running app. Run it before every launch and after any large change. Until Phase 7, use Chrome's phone view at http://localhost:3030 (F12, then Ctrl+Shift+M, width 360 and then 390). From Phase 7, use real phones (Android and iPhone) over mobile data.

**The database rules have their own tests.** The verify scripts in `supabase/tests/` check every rule for every role. This checklist checks what people see and click. Where a section says "blocked", the database also refuses; here we check that the screen says so clearly instead of crashing.

## Accounts and data you need

Use addresses you can open (Gmail "+" addresses work, for example `yourname+s1@gmail.com`).

| Name in this plan | What it is |
|---|---|
| **SA** | The super admin. |
| **AD** | An admin (not super admin). Section 9 creates it if it does not exist. |
| **TA** | A teacher who teaches course A. |
| **TB** | A teacher who teaches a different course (B), not course A. |
| **S1** and **S2** | Two students who will link as a couple (Section 3). |
| **S3** | A student with no partner, never approved for course A. |
| **SX** | A throwaway student, used only to test account deletion (Section 11). |

- At least two published course types, and courses A and B, each with a few published lessons. The sample content (`supabase/scripts/dev_seed.sql`) is enough before launch.
- Course A has, in its first lessons: an unlisted YouTube video, at least one exercise, an assignment and one attached file.
- One draft course (not published), to check that visitors and students never see it.
- A PDF (under 10 MB) to upload as an assignment, and a file over 10 MB to check the limit.

**Language note:** every page exists in Amharic (`/am/...`, the default) and English (`/en/...`). Check each section in Amharic first, then switch to English with the language button in the header and spot-check. Amharic dates are Ethiopian (for example ታኅሣሥ 1፣ 2019 ዓ.ም.); English dates show Gregorian · Ethiopian.

---

## 1. Visitor (signed out)

### 1.1 Landing page: `/am` and `/en`
- [ ] `http://localhost:3030/` opens `/am`
- [ ] Hero: logo whole (not cropped or stretched), title, Browse courses and Register buttons
- [ ] "How it works" steps, course types (published types only), "What you get", the verse and the FAQ show in both languages
- [ ] Intro video (when the super admin has set one): a thumbnail with a play button under the hero; tapping it plays the video; the English page shows the English video, or the Amharic one if none is set
- [ ] FAQ items open and close on tap
- [ ] Contact: the phone number calls +251961008600; WhatsApp opens a chat with that number; the website link opens betedokimas.com
- [ ] Footer: privacy, terms and delete-account links work; Telegram, Instagram and TikTok icons open the Bete Dokimas pages
- [ ] At 360 px nothing runs off the side of the screen, and Amharic lines are not cut off at the top or bottom

### 1.2 Course catalogue
- [ ] `/am/courses` shows a card per published course type, and never a draft type
- [ ] A type card opens `/am/types/<web address>` with one card per published course
- [ ] A course card opens `/am/courses/<web address>`: description, instructor, phases with lesson titles and lock icons
- [ ] A course with an intro video shows it under the title (thumbnail first; it plays when tapped). A course without one shows no video block
- [ ] The course page shows no lesson video, notes, exercises or files
- [ ] "Register and request access" opens the register form with that course already chosen
- [ ] The draft course's address gives "not found" (try it by typing the address)

### 1.3 Legal pages
- [ ] `/am/privacy` and `/am/terms` show every section, with the "last updated" date as an Ethiopian date
- [ ] `/en/privacy` and `/en/terms` show the same sections in English, with the date as Gregorian · Ethiopian
- [ ] Lists inside a section show as bullet points
- [ ] The links at the bottom of each page lead to the other legal page

### 1.4 Pages that need an account
- [ ] `/am/me`, `/am/teacher`, `/am/admin`, `/am/super/staff`, `/am/learn/<course>` and a lesson address each ask to log in (no crash, no empty page)
- [ ] The login link from those pages returns you to the page you wanted after logging in

### 1.5 Not found and errors
- [ ] `/am/no-such-page` shows the Amharic "not found" page with a way home; `/en/no-such-page` shows the English one
- [ ] While a signed-in page is loading on a slow connection (DevTools → Network → "Slow 4G"), a spinner with "Loading…" shows under the header

### 1.6 Search engines and sharing (before launch)
- [ ] `/robots.txt` says `Disallow: /` (the site is hidden until launch)
- [ ] `/sitemap.xml` lists the home, courses, privacy and terms pages and every published course and type, in both languages
- [ ] Pasting a course address into Telegram (after launch) shows a preview image with the course title, Amharic letters drawn correctly

---

## 2. Register, log in, email links

### 2.1 Register: `/am/register`
- [ ] Register **S1** with a course chosen in "Course you are requesting"
- [ ] The line "By registering you agree to the Terms and the Privacy policy" is above the button, and both links open in a new tab
- [ ] Empty or wrong fields give clear messages (bad email, short password, passwords not matching)
- [ ] After registering, the page says to check your email
- [ ] The confirmation email arrives (check Spam too), in both languages, with the Bete Dokimas look
- [ ] The email button opens a page with a button; nothing happens until you press it; then you are signed in
- [ ] Register **S2** (no course), **S3** and **SX** the same way

### 2.2 Log in and out
- [ ] A wrong password says the email or password is incorrect
- [ ] Logging in as a student opens `/me`; as a teacher `/teacher`; as an admin `/admin`
- [ ] The header shows your initial, name and role; Log out works and returns you to the public pages
- [ ] Opening `/am/login` while logged in sends you to your own page

### 2.3 Forgot password
- [ ] `/am/forgot-password` sends a reset email
- [ ] The email button leads to a "new password" form; after saving, you can log in with the new password
- [ ] Using the same email link a second time says it has expired or was used

---

## 3. Student and couple

Log in as **S1**.

### 3.1 Dashboard: `/am/me`
- [ ] The course chosen at sign-up shows as "Awaiting approval" with the 4-step timeline and the request date
- [ ] "Other courses" lists published courses with Preview and Request access
- [ ] The couple card offers "Create invite code"

### 3.2 Linking a couple
- [ ] **S1** creates an invite code; it can be copied or shared
- [ ] **S2** logs in and joins with that code; both dashboards now show the partner's name
- [ ] The same code does not work a second time
- [ ] **S3** cannot join the couple (the code is used; a third person is refused)
- [ ] The wedding date can be set and shows as an Ethiopian date in Amharic and Gregorian · Ethiopian in English
- [ ] **S2** now also has the pending request for **S1**'s course (one request covers the couple)

### 3.3 Requesting a course
- [ ] On a course page, "Request access" shows a note that the request also goes to the partner
- [ ] After requesting, the box says "Awaiting approval" with the date; pressing again changes nothing
- [ ] The request shows on the dashboard timeline

### 3.4 Email language
- [ ] A student who registered on `/en/register` gets English first in every email; one who registered on `/am/register` gets Amharic first

---

## 4. Admin: course requests

Log in as **AD** (or **SA**).

### 4.1 Requests queue: `/am/admin/requests`
- [ ] The header menu shows "Requests" with the number waiting
- [ ] **S1** and **S2**'s requests for the same course share one card, with "Approve both", "Approve: [name]" and "Reject"
- [ ] "Approve both": the card leaves the queue, a toast says the emails were sent, and both students get the approval email (their own language first)
- [ ] Reject asks to confirm before saving
- [ ] The history lists the latest decisions; Revoke asks to confirm; Re-approve works on a rejected or revoked row
- [ ] At 360 px the history table scrolls sideways inside its box, not the whole page

### 4.2 What the student sees after each decision
- [ ] Approved: the course is under "My courses" with a Start/Continue button
- [ ] Rejected or revoked: "Not approved" / "Access removed" with the phone number, and no new request button
- [ ] After a revoke, an open lesson page of that course no longer plays the video after a reload

---

## 5. Learning (approved student)

Log in as **S1** (approved for course A).

### 5.1 Course outline: `/am/learn/<course A>`
- [ ] Phases and lessons with progress; later lessons locked if the course is sequential
- [ ] Opening a locked lesson by typing its address says it is locked, with a way back

### 5.2 Lesson page
- [ ] The video plays; progress grows while it plays
- [ ] Skipping ahead does not count the skipped part; playing at 2× speed does not count faster than real time
- [ ] Exercises: submitting with no answer is refused; a wrong answer is marked wrong and the correct option is shown; a right answer is marked right
- [ ] Attached files open (the link works for about a minute)
- [ ] Assignment: uploading a PDF works and the file opens; a file over 10 MB is refused with a clear message
- [ ] Question: asking a question shows it as waiting for a reply
- [ ] Notes: typed notes are still there after a reload
- [ ] When the completion rules are met, the lesson is marked done and the next lesson opens
- [ ] Finishing the last lesson shows the congratulations card; the dashboard shows 100%

### 5.3 Partner
- [ ] **S2** sees **S1**'s progress bars in the couple card
- [ ] **S2** sees **S1**'s question on the same lesson, but not **S1**'s assignment file or notes

### 5.4 Not approved
- [ ] **S3** opening course A's outline or a lesson address sees "You do not have access", with a link to the course page

---

## 6. Teacher

Log in as **TA**.

### 6.1 Teacher dashboard: `/am/teacher`
- [ ] The banner names only the courses **TA** teaches, with "Open lessons" buttons
- [ ] Progress tab: **S1** and **S2** listed by name only (no email or phone)
- [ ] Review tab: **S1**'s assignment, and the uploaded file opens
- [ ] "Ask for revision" without feedback is refused; with feedback it saves
- [ ] **S1** sees "Feedback from [TA's name]" on the lesson and gets the review email; **S1** can resubmit
- [ ] After the resubmission, "Accept" saves and the card leaves the list
- [ ] Questions tab: replying saves; **S1** sees the reply with the name and gets the email
- [ ] Opening a lesson of course A shows who asked each question

### 6.2 What a teacher cannot do
- [ ] **TB** sees nothing of course A on `/teacher` (no students, work or questions)
- [ ] **TB** opening a lesson address of course A sees "You do not have access"
- [ ] **TA** opening `/am/admin`, `/am/admin/content` and `/am/super/staff` sees "You do not have permission", with a link to their own page
- [ ] **TA** sees no Request access buttons on course pages

---

## 7. Admin: overview, students, content

Log in as **AD**.

### 7.1 Overview: `/am/admin`
- [ ] Five tiles with counts, each opening the matching list
- [ ] **AD** does not see the audit entries (only **SA** does)

### 7.2 Students: `/am/admin/students`
- [ ] The same three tabs as the teacher, for every course, with a course filter
- [ ] Email and phone are shown here (admins only)
- [ ] Reviewing and replying work as in Section 6.1

### 7.3 Content studio: `/am/admin/content`
- [ ] The tree of types and courses, with publish switches and ↑ ↓ ordering
- [ ] Course type: change titles, description, icon, web address; saved after a reload
- [ ] Instructor: name, title, biography, photo, teacher account link
- [ ] Course: details, cover image (over 5 MB or a wrong file type is refused), publish switch, "Public page" link
- [ ] Phases and lessons: add, rename, reorder, publish, delete
- [ ] Lesson: titles, notes, YouTube link (the video shows and its length is read); a private video gives a clear message
- [ ] Exercises with the correct answer marked; assignment prompt; file attachments
- [ ] Course page → "Intro video (public)": paste an Amharic and an English YouTube link, save; both show on the public course page in their language. Clearing both links removes the video
- [ ] Each course row on the content page has an "Add intro video" button ("Introduction video" with a tick once set) and an Edit button; the first opens the course at the video card
- [ ] A course page without an intro video shows admins an "Add intro video" button under the title; visitors, students and teachers see nothing there
- [ ] Pasting a lesson's video as an intro video is refused with a clear message, and the other way round
- [ ] **AD** does not see the "Home page video" card on the content page
- [ ] Deleting a published course or lesson is refused until it is moved back to draft
- [ ] A draft course is visible to staff with "Draft: only staff can see this page", and not found for visitors and students

### 7.4 What an admin cannot do
- [ ] **AD** opening `/am/super/staff` or `/am/super/audit` sees "You do not have permission"

---

## 8. Super admin

Log in as **SA**.

### 8.1 Staff: `/am/super/staff`
- [ ] "Add staff member" sends an invite email; the invite link leads to setting a password
- [ ] Ticking and unticking roles saves; **SA** cannot change their own role
- [ ] "Teaches": ticking a course for **TA** gives **TA** that course at once; unticking removes it at once
- [ ] Deactivate asks to confirm; afterwards the person has no staff roles or courses but can still log in as a regular user

### 8.2 Home page video: `/am/admin/content`
- [ ] The "Home page video (public)" card is at the top; saving a link shows the video on the home page; clearing it removes the video

### 8.3 Audit log: `/am/super/audit`
- [ ] Recent entries for requests, decisions, role changes, content changes (including intro videos), reviews, replies and account deletion
- [ ] "Accounts and couples" shows the "account.deleted" entries
- [ ] The kind filter and the staff filter both narrow the list
- [ ] The overview page (`/am/admin`) shows the six latest entries for **SA**

---

## 9. Navigation per role

- [ ] Visitor: Home, Courses, Log in, Register
- [ ] Student: My courses, Courses; no staff links
- [ ] Teacher: Teacher, Courses; no admin links
- [ ] Admin: Overview, Requests (with the number waiting), Students, Content
- [ ] Super admin: the admin links plus Staff and Audit log
- [ ] The logo in the header leads to each person's own start page
- [ ] The language button keeps you on the same page in the other language

---

## 10. Language, dates, look

- [ ] No English words on Amharic pages, and no Amharic on English pages (except names)
- [ ] Ge'ez text is not cut off in buttons, badges, tabs or cards, at 360 px
- [ ] Dates: Ethiopian in Amharic; Gregorian · Ethiopian in English; a date late in the evening shows the Addis Ababa day
- [ ] Every page at 360 and 390 px: no sideways scrolling of the whole page; buttons are easy to tap
- [ ] Brand colours, kaba band and logo as on the landing page; the logo is never stretched or recoloured

---

## 11. Account deletion: `/am/delete-account`

- [ ] Signed out: the page explains what deletion removes, with a login link that comes back to this page
- [ ] Logged in as **TA** or **AD**: a note says staff accounts are closed by the super admin, and there is no button
- [ ] Log in as **SX**: request a course, get it approved, upload an assignment file, ask a question
- [ ] "Delete my account" asks to confirm; after confirming, you are signed out and back on the home page with a message
- [ ] **SX** can no longer log in
- [ ] In Supabase → Storage → submissions, **SX**'s folder is gone
- [ ] The audit log has one "account deleted" entry, with no name or email
- [ ] If **SX** had a partner: the partner's account, progress and access are untouched, and the couple card no longer shows **SX**

---

## 12. Emails (all in both languages, the reader's language first)

- [ ] Sign-up confirmation
- [ ] Staff invite
- [ ] Password reset
- [ ] Course approved
- [ ] Assignment reviewed (with the feedback)
- [ ] Question answered (with the reply)
- [ ] Each arrives in the inbox, not Spam, with the sender "Bete Dokimas", and every button works

---

## 13. Before launch (Phase 7)

- [ ] `ALLOW_INDEXING=true` on the VPS; `/robots.txt` then allows the public pages and lists the sitemap
- [ ] Sitemap and share images use https://learn.betedokimas.com
- [ ] Sample content removed (`supabase/scripts/dev_seed_remove.sql`), and test accounts deleted
- [ ] Every role's main path (Sections 2 to 8) run once more on the live site, on an Android phone and an iPhone, over mobile data
