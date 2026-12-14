# Tests to do before deployment

Every test that was skipped or postponed from Phase 1 to Phase 6, plus the intro videos, in one place. Finish this list before the Phase 7 deploy.

- **Do the tests in order.** Later tests use the accounts and the course made in earlier ones.
- **You can stop after any phase** and continue another day. The accounts stay.
- Tick a test when the result matches **You should see**: change `[ ]` to `[x]`.
- If something is different, write it on the **Notes** line, take a screenshot, and carry on with the next test.

Not in this list, because you already tested it: registering and logging in, building a course as super admin, request / approve / reject / revoke with their emails, one full lesson as a student on a phone-size screen, and showing the course and home page videos.

| Part | Tests | What it covers |
|---|---|---|
| Get ready | – | Windows, test people, test files |
| Phase 1 | 1.1 – 1.9 | Couples, staff, password reset |
| Phase 2 | 2.1 – 2.6 | Content studio as an admin, uploads, deleting |
| Phase 3 | 3.1 – 3.6 | Approving couples |
| Phase 4 | 4.1 – 4.7 | Lessons, partners, uploads |
| Phase 5 | 5.1 – 5.10 | Teacher, reviews, students page, audit log |
| Phase 6 | 6.1 – 6.6 | Texts, public pages, deleting an account |
| Intro videos | 7.1 – 7.3 | Rules for public videos |
| Finish | 8.1 – 8.4 | Emails, deleting the test accounts and test course |

---

## Get ready

### A. Start the site

1. In VS Code, open the top menu **Terminal → New Terminal**.
2. Type `npm run dev` and press Enter. If it says port 3030 is already in use, the site is already running.
3. Open http://localhost:3030/en in Chrome. The first load of each page is slow on this computer. That is normal and will not happen on the real server.

### B. Use the English pages

Use addresses that start with `/en/`, so the button names match this document. The Amharic pages are checked in their own steps.

### C. Open three windows

Each window holds a different logged-in person.

| Window | How to open it | Who is logged in |
|---|---|---|
| **Window 1** | Chrome, normal | You, the super admin |
| **Window 2** | Chrome, press **Ctrl+Shift+N** (incognito) | Sara, unless a test says otherwise |
| **Window 3** | Microsoft Edge, press **Ctrl+Shift+N** (InPrivate) | Changes. Each test says who |

Log out and log in are both at the **top right** of every page.

### D. The test people

Gmail ignores everything after a `+`, so all these emails arrive in your own inbox. Replace `yourname` with your Gmail name.

| Person | Email | Role |
|---|---|---|
| Sara Test | `yourname+sara@gmail.com` | Student, partner of Samuel |
| Samuel Test | `yourname+samuel@gmail.com` | Student, partner of Sara |
| Ruth Test | `yourname+ruth@gmail.com` | Student, partner of Dawit |
| Dawit Test | `yourname+dawit@gmail.com` | Student, partner of Ruth. This account is deleted in test 6.6 |
| Abel Test | `yourname+abel@gmail.com` | Teacher |
| Marta Test | `yourname+marta@gmail.com` | Admin (not super admin) |

- Use any phone number, for example `+251911000001`.
- Choose one password for all of them. Keep it on paper, not in this file.

### E. How to open an email button in the right window

Every time a test says **"open the email link in Window X"**:

1. In Gmail, **right-click** the button in the email (use the English button).
2. Press **Copy link address**.
3. Click into Window X, paste the address at the top, and press Enter.

Do not click the button directly. It would open in Window 1 and log you out as super admin.

### F. Make the test files

1. Press the **Windows key**, type `PowerShell`, press Enter.
2. Paste all of this and press Enter:

```powershell
$f = "$([Environment]::GetFolderPath('Desktop'))\bete-test-files"
New-Item -ItemType Directory -Force $f | Out-Null
[IO.File]::WriteAllBytes("$f\too-big-image.jpg", (New-Object byte[] 6MB))
[IO.File]::WriteAllBytes("$f\file-19mb.pdf", (New-Object byte[] 19MB))
[IO.File]::WriteAllBytes("$f\too-big-file.pdf", (New-Object byte[] 21MB))
[IO.File]::WriteAllBytes("$f\homework-9mb.pdf", (New-Object byte[] 9MB))
[IO.File]::WriteAllBytes("$f\too-big-homework.pdf", (New-Object byte[] 11MB))
[IO.File]::WriteAllText("$f\wrong-type.txt", "test")
```

3. A folder **bete-test-files** appears on your desktop with 6 files. They are empty files of the right size, so they do not open. That is expected.
4. Copy 5 **real** files of your own into the same folder:
   - a photo (JPG, between 3 and 5 MB if you can; a phone photo is usually right);
   - a second, smaller photo;
   - a small PDF;
   - a Word file (`.docx`);
   - a short audio file (`.mp3`).

---

## Phase 1: Accounts, couples and staff

### 1.1 Sara registers and makes an invite code
- [ ] Done

1. **Window 2:** open http://localhost:3030/en/register.
2. Full name `Sara Test`, Sara's email, a phone number and your test password.
3. **Course you are requesting:** leave it on **I will choose later**.
4. Press **Create account**.
5. Open the email link in **Window 2**, press **Confirm my email**, then **Go to my page**.
6. Find the card **Your couple** (on the right; lower down on a small screen). Press **Create invite code**.
7. Press **Copy** and paste the code into Notepad.

**You should see:** a code like `ABCD-EFGH`, and **Copy** changes to **Copied** for a moment.

Notes:

### 1.2 Samuel joins while registering, and asks for a course
- [ ] Done

1. **Window 3:** open http://localhost:3030/en/register.
2. Fill in `Samuel Test`, Samuel's email, a phone number and the password.
3. **Course you are requesting:** choose **(Sample) Getting ready for the wedding**.
4. **Partner's invite code (optional):** paste Sara's code.
5. Press **Create account**. Open the email link in **Window 3**, press **Confirm my email**, then **Go to my page**.
6. **Window 2:** reload Sara's page (F5).

**You should see:**
- Samuel's couple card says **Samuel & Sara**. Sara's says **Sara & Samuel**, and the invite code is gone.
- **Both** pages show (Sample) Getting ready for the wedding under **Waiting for approval**, even though only Samuel asked for it.

Notes:

### 1.3 The wedding date shows for both
- [ ] Done

1. **Window 2 (Sara):** in **Your couple**, press **Add the wedding date**, pick a date, press **Save**.
2. **Window 3 (Samuel):** reload the page.
3. **Window 3:** press **Change** next to the date, pick another date, press **Save**.
4. **Window 2:** reload. Then press **አማ** at the top to see the Amharic page. Press **EN** to come back.

**You should see:** the message "Wedding date saved.", the same date on both pages, an Ethiopian date on the Amharic page, and Gregorian · Ethiopian on the English page.

Notes:

### 1.4 Wrong codes are refused
- [ ] Done

1. **Window 3:** press **Log out** (Samuel). Open http://localhost:3030/en/register.
2. Register `Ruth Test`. **Course you are requesting:** choose **(Sample) Marriage in the teaching of the Church**. Leave the partner code empty. Confirm the email in **Window 3** and press **Go to my page**.
3. In **Your couple**, find the box **Have your partner's code?** Type each of these and press **Link**:
   1. `ABC`
   2. Sara's old code (from Notepad)
4. Press **Create invite code**. Copy Ruth's code to Notepad.
5. Type Ruth's **own** code in the same box and press **Link**.

**You should see** a red message each time:
1. `ABC` → "The code has 8 letters and numbers, like ABCD-EFGH."
2. Sara's used code → "This code is not valid or has already been used."
3. Ruth's own code → "This is your own code. Share it with your partner."

Notes:

### 1.5 Dawit joins from the dashboard
- [ ] Done

1. **Window 3:** log out Ruth. Register `Dawit Test` with **no** partner code and the course on **I will choose later**. Confirm the email in **Window 3** and press **Go to my page**.
2. In **Have your partner's code?**, paste Ruth's code and press **Link**.

**You should see:** the message "Linked with your partner.", the names **Dawit & Ruth**, and (Sample) Marriage in the teaching of the Church under **Waiting for approval**. Ruth asked for it before they were linked, so Dawit gets it too.

Notes:

### 1.6 Give a staff role to someone who has an account, and take it away
- [ ] Done

1. **Window 3:** log out Dawit. Register `Abel Test` (no course, no code). Confirm the email in **Window 3** and press **Go to my page**.
2. **Window 1 (you):** top menu **Staff**. At the bottom, in **Add staff member**, type Abel's email, choose **Teacher** in **Role**, press **Add**.
3. **Window 3:** open http://localhost:3030/en/teacher.
4. **Window 1:** in Abel's row, untick **Teacher**.
5. **Window 3:** reload the page.
6. **Window 1:** add Abel again as in step 2. Abel stays a teacher from now on.

**You should see:**
- Step 2: "Role given to an existing account." and a new row for Abel.
- Step 3: the **Teacher dashboard** with "No courses assigned yet."
- Step 4: "Role updated." and the row is gone.
- Step 5: "This page is not available for your role".
- In your own row there are no checkboxes, only "You cannot change your own role".

Notes:

### 1.7 Invite a new admin by email
- [ ] Done

1. **Window 1:** **Staff → Add staff member**. Full name `Marta Test`, Marta's email, **Role: Admin**, press **Add**. (Marta has never registered. That is the point of this test.)
2. **Window 3:** log out Abel.
3. Open the email link in **Window 3**. The subject is "የቤተ ዶኪማስ ግብዣ · Your Bete Dokimas invitation".
4. Press **Continue**, type your test password twice, press **Save password**.

**You should see:** "Staff member added. An invite email has been sent." in Window 1. In Window 3 the page says **Welcome**, then Marta lands on **Admin overview**, logged in.

Notes:

### 1.8 Forgotten password
- [ ] Done

1. **Window 3:** log out Marta. Open http://localhost:3030/en/login and press **Forgot password?**
2. Type **Abel's** email and press **Send the link**.
3. Open the email link in **Window 3**. Press **Continue**.
4. Type a **new** password twice and press **Save password**. Write it down; Abel uses it from now on.
5. Log out. Try to log in as Abel with the **old** password, then with the **new** one.
6. Log out. Paste the same email link again and press **Continue**.

**You should see:**
- Step 4: you land on Abel's teacher page.
- Step 5: the old password gives "The email or password is incorrect." The new one works.
- Step 6: "This link no longer works".

Notes:

### 1.9 Log out really logs out
- [ ] Done

1. **Window 3:** make sure nobody is logged in.
2. Open these one by one: http://localhost:3030/en/me, http://localhost:3030/en/teacher, http://localhost:3030/en/admin.

**You should see:** "Please log in" on all three.

Notes:

---

## Phase 2: Content studio

### 2.1 What an admin can and cannot open
- [ ] Done

1. **Window 3:** log in as **Marta**.
2. Look at the top menu.
3. Open http://localhost:3030/en/super/staff, then http://localhost:3030/en/super/audit.
4. Open **Content** in the top menu.

**You should see:**
- The menu has **Overview, Requests, Students, Content**. It has no **Staff** and no **Audit log**.
- Both addresses in step 3 say "This page is not available for your role".
- The Content page opens, and it has **no** "Home page video (public)" card.

Notes:

### 2.2 An admin builds a whole course
- [ ] Done

This makes the **Test course** that the next tests use. Stay in **Window 3 (Marta)**, on **Content**.

1. Press **+ New course type**. Title (Amharic) `የሙከራ ዓይነት`, Title (English) `Test type`. Press **Save**.
2. On the Content page, find **Test type** and press its **Draft** switch. It changes to **Published**.
3. Press **Instructors**, then **+ New instructor**. Name (Amharic) `የሙከራ መምህር`, Name (English) `Test teacher`. Press **Save**.
4. Go back to **Content** and press **+ New course**:
   - Course type: **Test type**. Instructor: **Test teacher**.
   - Title (Amharic) `የሙከራ ኮርስ`, Title (English) `Test course`.
   - **Web address** fills itself in as `test-course`.
   - **Untick** "Lessons open in order".
   - Press **Create course**.
5. Under **Phases and lessons**, press **+ Add phase**. Title `ምዕራፍ 1` and `Phase one`. Press **Add**.
6. Press **+ Add lesson**. Title `ትምህርት 1` and `Lesson one`. Press **Add**. The lesson page opens.
7. On the lesson page:
   - **YouTube link or ID:** paste your unlisted test video. To find it: open a second tab, **Content → (Sample) Marriage in the teaching of the Church → Edit**, open the lesson that has a video, and copy what is in the same box.
   - Wait until the length fills in, then press **Save**.
   - Under **Assignment**, press **+ Add assignment**, type any sentence in both languages, press **Save**.
   - Press the **Draft** switch at the top, so it says **Published**.
8. Press **Test course** in the small links at the top. Press **+ Add lesson** again: `ትምህርት 2` and `Lesson two`. Publish it too. It needs no video.
9. Go back to **Test course** and press the **Draft** switch at the top right. Press **Public page**.

**You should see:** "Saved." or "Published." after each step, and a public course page with one phase and two lessons, each with a lock.

Notes:

### 2.3 Image limits
- [ ] Done

**Window 3 (Marta): Content → Test course → Edit**, then the **Cover image** card on the right.

1. Press **Upload image** and choose `too-big-image.jpg`.
2. Press it again. In the file window, change the file type list (bottom right) to **All files** and choose `wrong-type.txt`.
3. Press it again and choose your real 3 to 5 MB photo.
4. Do the same three steps with the **Photo** of the instructor: **Content → Instructors → Test teacher**.

**You should see:**
- Step 1: "The image is larger than 5 MB."
- Step 2: "Use a JPG, PNG or WebP image."
- Step 3: "Image saved.", and the photo shows here and on the public course page.

Notes:

### 2.4 Lesson file limits, with a large file and an audio file
- [ ] Done

**Window 3 (Marta): Content → Test course → Edit → Lesson one**, then **Attachments**.

1. Press **Add file** and choose `too-big-file.pdf`.
2. Press it again, choose **All files** in the type list, and pick `wrong-type.txt`.
3. Press it again and choose `file-19mb.pdf`. This can take several minutes. Wait until the button stops saying "Please wait…".
4. Press it again and choose your `.mp3` file.
5. Press it again and choose your small real PDF.
6. Press the name of the `.mp3`, then the name of the small PDF.

**You should see:**
- Step 1: "The file is larger than 20 MB."
- Step 2: "Use a PDF, an image (JPG, PNG, WebP) or audio (MP3, M4A)."
- Steps 3 to 5: "File added." each time, and three files in the list.
- Step 6: the audio plays and the PDF opens, each in a new tab. (`file-19mb.pdf` is an empty test file and will not open.)

Notes:

### 2.5 Deleting a lesson and a phase also removes their files
- [ ] Done

1. **Window 3 (Marta):** open **Test course → Edit**. Press **+ Add phase**: `ይሰረዝ` and `Delete me`. Press **Add**.
2. In **Delete me**, add a lesson `ሀ` / `Delete A`. On its page, press **Add file** and add your small PDF.
3. Look at the address at the top of the browser. The long code after `/lessons/` is the lesson's ID. Copy it to Notepad.
4. Go back to the course and add a second lesson in **Delete me**: `ለ` / `Delete B`. Add the same PDF. Copy its ID too.
5. **Window 1:** open https://supabase.com/dashboard, open the project, then **Storage** (left sidebar) → **lesson-files**. There is a folder for each lesson, named with its ID.
6. **Window 3:** open **Delete A**. Press the **Draft** switch so it is **Published**, and look at the **Delete** section at the bottom. Then switch it back to **Draft**.
7. Press **Delete this lesson**, then **Yes, delete**.
8. On the course page, find the phase **Delete me** and press **Rename**. At the bottom of the box that opens, press **Delete phase**, then **Yes, delete**.
9. **Window 1:** refresh the Storage page.

**You should see:**
- Step 6: while it is published there is no delete button, only "Move it back to draft before deleting it."
- Steps 7 and 8: "Deleted."
- Step 9: both folders are gone. **Lesson one**'s folder is still there.

Notes:

### 2.6 A teacher sees their draft course; students and visitors do not
- [ ] Done

1. **Window 1 (you):** **Staff** → Abel's row → under **Teaches**, tick **(Sample) The first year**. This course is a draft.
2. **Window 3:** log out Marta and log in as **Abel** (with the new password). Open http://localhost:3030/en/courses/sample-first-year.
3. **Window 2 (Sara):** open the same address.
4. **Window 3 (Abel):** open http://localhost:3030/en/admin, then http://localhost:3030/en/admin/requests, then http://localhost:3030/en/admin/content.

**You should see:**
- Step 2: the course, with "Draft: only staff can see this page." Abel sees **no** "Add intro video" and **no** "Edit" button.
- Step 3: "Page not found".
- Step 4: "This page is not available for your role" on all three.

Notes:

---

## Phase 3: Requests and approvals

### 3.1 Approve only one partner
- [ ] Done

1. **Window 1 (you):** top menu **Requests**. Find the card **Sara Test & Samuel Test** for (Sample) Getting ready for the wedding.
2. Press **Approve: Samuel**.
3. **Window 2 (Sara):** reload **My courses**.
4. **Window 1:** Sara is now alone on the card. Press **Approve**.
5. **Window 2:** reload again.

**You should see:**
- Before step 2, the card has **Approve both**, **Approve: Sara**, **Approve: Samuel** and **Reject**.
- Step 2: "Approved. A notification email has been sent."
- Step 3: Sara is still under **Waiting for approval**.
- Step 5: Sara has the course with a **Start** button.
- Samuel's email arrives first and Sara's later, both with English at the top, because they registered on the English page.

Notes:

### 3.2 Approve both together
- [ ] Done

1. **Window 2 (Sara):** open http://localhost:3030/en/courses/test-course. Press **Request access**.
2. **Window 1:** open **Requests** (reload it). Find the Sara and Samuel card for **Test course** and press **Approve both**.
3. **Window 2:** reload the course page.

**You should see:**
- Step 1: the note "The request also goes to your partner." under the button, then "Your request has been sent for you and your partner."
- Step 2: the card leaves the list, and two emails arrive.
- Step 3: "This course is open to you." with the button **Open lessons**.

Notes:

### 3.3 When the email cannot be sent
- [ ] Done

1. In VS Code, open the file `.env.local` (left side, in the main project folder).
2. Put a `#` at the very start of the line that begins with `RESEND_API_KEY=`. Change nothing else. Press **Ctrl+S**. Never send this file, or a screenshot of it, to anyone.
3. Wait about 10 seconds.
4. **Window 1:** **Requests** → the card **Ruth Test & Dawit Test** → press **Approve: Ruth**.
5. Go back to `.env.local`, **remove the `#`**, and press **Ctrl+S**.

**You should see:** "Approved. The email was not sent; please let them know by phone." Ruth moves to the **Decided** list as **Approved**, and no email arrives.

If it says the email *was* sent, the site has not noticed the change yet. Leave the `#` in place, restart the site (click into its terminal, press **Ctrl+C**, run `npm run dev`), then in the **Decided** list press **Revoke** and **Re-approve** on Ruth's row. **Re-approve** sends the email again, so the message should now appear. Then do step 5.

Notes:

### 3.4 Two admins decide at the same moment
- [ ] Done

1. **Window 3:** log out Abel and log in as **Marta**. Open **Requests**.
2. **Window 1 (you):** open **Requests** too. Both windows show **Dawit Test**'s card. Do not reload either one.
3. **Window 1:** press **Approve**.
4. **Window 3:** without reloading, press **Approve** on the same card.

**You should see:** Window 1 says "Approved. A notification email has been sent." Window 3 says "This request was already changed. The page has been refreshed.", or the card simply disappears as the page refreshes. Dawit gets **one** email, not two.

Notes:

### 3.5 An admin can revoke and re-approve
- [ ] Done

1. **Window 3 (Marta):** **Requests** → the **Decided** table → Sara's row for (Sample) Getting ready for the wedding → **Revoke** → **Yes, revoke**.
2. **Window 2 (Sara):** reload **My courses**.
3. **Window 3:** press **Re-approve** on the same row.

**You should see:** Sara's course shows "Access removed", and after step 3 it is open again. Marta's name is in the **Decided by** column.

Notes:

### 3.6 Student and request pages on a phone-size screen
- [ ] Done

1. **Window 2 (Sara)** on **My courses**: press **F12**, then **Ctrl+Shift+M**. At the top of the page, set the width to `360`.
2. Scroll the whole page. Then open **Courses** and the **Test course** page.
3. Press **አማ** and look at the same pages in Amharic.
4. Repeat with the width `390`.
5. **Window 1 (you):** do the same on **Requests**. Press **F12** to close the panel when done.

**You should see:** nothing cut off, no text outside its box, and the page itself does not slide sideways. The **Decided** table may slide inside its own box; that is correct.

Notes:

---

## Phase 4: Lessons

### 4.1 Lessons in any order
- [ ] Done

1. **Window 2 (Sara):** **My courses** → Test course → **Course outline**.
2. Open **Lesson two** without doing Lesson one.
3. Press **Complete lesson**.

**You should see:** Lesson two opens (no lock), "This lesson has no video." is ticked, then "Well done! Lesson completed." The outline shows 1 of 2 lessons done.

Notes:

### 4.2 Partners see each other's progress
- [ ] Done

1. **Window 3:** log out Marta, log in as **Samuel**. Look at **Your couple** on the **My courses** page.

**You should see:** under **Progress for both of you**, Test course shows **You 0%** and **Sara 50%**.

Notes:

### 4.3 Homework files: wrong type, too big, Word
- [ ] Done

1. **Window 2 (Sara):** open **Lesson one** of Test course, then the **Assignment** tab.
2. Press **Attach a file (optional)**. In the file window choose **All files**, then `wrong-type.txt`.
3. Press it again and choose `too-big-homework.pdf`.
4. Press it again and choose your Word file. Type a sentence in the box too. Press **Submit**.
5. Press the name of the file.
6. **Window 3 (Samuel):** open the same lesson → **Assignment** → attach `homework-9mb.pdf` and press **Submit**. Wait for it to finish.

**You should see:**
- Step 2: "Use a PDF, JPG, PNG, WebP or Word (.docx) file."
- Step 3: "The file is larger than 10 MB."
- Step 4: "Assignment submitted." and the label "Submitted, awaiting review".
- Step 5: the Word file downloads and opens.
- Step 6: it is accepted, because it is under 10 MB. (An empty test file; it will not open.)

Notes:

### 4.4 A student opens the lesson's files
- [ ] Done

1. **Window 2 (Sara):** Lesson one → **Notes** tab → **Attachments**.
2. Press the `.mp3`, then the small PDF.

**You should see:** the audio plays and the PDF opens.

Notes:

### 4.5 What partners can and cannot see
- [ ] Done

1. **Window 2 (Sara):** Lesson one → **Questions** tab. Type `Question from Sara` and press **Ask**.
2. **My notes** tab: type `Private note from Sara`. Wait for "Saved".
3. **Window 3 (Samuel):** open Lesson one (reload). Look at **Questions**, **Assignment** and **My notes**.
4. **Window 3:** in **Questions**, type `Question from Samuel` and press **Ask**.

**You should see:** Samuel sees **Sara's question**, but in **Assignment** only Samuel's own work, and **My notes** is empty. Nothing of Sara's homework or notes is visible.

Notes:

### 4.6 A slow connection
- [ ] Done

1. **Window 2 (Sara)** on **My courses**: press **F12**, open the **Network** tab (top of the panel). Find the list that says **No throttling** and choose **3G** (or **Slow 4G**).
2. Open Test course, then Lesson one. Play the video for a minute.
3. Set the list to **Offline**. In the **Questions** tab, type something and press **Ask**.
4. **Set it back to No throttling** and press **F12**.

**You should see:**
- A round spinner with "Loading…" while pages load, never a blank page.
- The video plays, though it may pause to load.
- Step 3: a red message such as "Something went wrong. Please try again." Your text is still in the box.

Notes:

### 4.7 The lesson page in both languages and sizes
- [ ] Done

1. **Window 2 (Sara)** on Lesson one, in English: look at it at full width.
2. Press **F12**, then **Ctrl+Shift+M**, and set the width to `390`, then `360`. Open all five tabs.
3. Press **አማ** and look again at `360`.

**You should see:** the video fits the screen, all five tabs can be reached, and nothing is cut off.

Notes:

---

## Phase 5: Teacher, admin and super admin

### 5.1 The teacher's page
- [ ] Done

1. **Window 1 (you):** **Staff** → Abel's row → **Teaches** → tick **Test course**.
2. **Window 3:** log out Samuel, log in as **Abel**.
3. Look at the three tabs: **Student progress**, **Review assignments**, **Questions**.

**You should see:**
- "You only see your own courses:" with **Test course** and **(Sample) The first year**.
- Sara and Samuel by **name only**. No email and no phone number.
- 2 assignments and 2 questions waiting. Nothing from the other sample courses.

Notes:

### 5.2 The teacher opens lessons
- [ ] Done

1. **Window 3 (Abel):** **Student progress** tab → press **Open lessons: Test course**. Open Lesson one.
2. Look at **Assignment** and **Questions**.
3. Open http://localhost:3030/en/learn/sample-marriage-teaching.

**You should see:**
- A **Staff preview** label. Every lesson opens. There is no Submit form and no Ask form.
- Under **Questions**, the names of who asked.
- Step 3: "This course is not open to you yet", because Abel does not teach it.

Notes:

### 5.3 Ask for a revision
- [ ] Done

1. **Window 3 (Abel):** top menu **Teacher** → **Review assignments** → Sara's card.
2. Press the name of the Word file.
3. Press **Ask for revision** with the feedback box **empty**.
4. Type `Please add one more example` and press **Ask for revision** again.

**You should see:**
- Step 2: the file downloads.
- Step 3: "Write feedback before asking for a revision."
- Step 4: "Review saved." and Sara's card is gone. Sara's email "Your assignment was reviewed" arrives, with the feedback in it.

Notes:

### 5.4 The student sends it again
- [ ] Done

1. **Window 2 (Sara):** Lesson one → **Assignment** (reload the page first).
2. Type a new answer, attach your smaller **photo**, press **Resubmit**.

**You should see:** first "Needs revision" and **Feedback from Abel Test** with the text. After step 2, "Submitted, awaiting review", with the photo as the file.

Notes:

### 5.5 Accept the work
- [ ] Done

1. **Window 3 (Abel):** **Teacher** → **Review assignments** (reload). Open the photo on Sara's card.
2. Type `Well done` and press **Accept**.
3. **Window 2 (Sara):** reload the lesson.

**You should see:** the photo opens, "Review saved.", a second email, and **Accepted** on Sara's page with no more form.

Notes:

### 5.6 Answer a question
- [ ] Done

1. **Window 3 (Abel):** **Questions** tab → Sara's question → type `Answer from Abel` → press **Reply**.
2. **Window 2 (Sara):** Lesson one → **Questions** (reload).

**You should see:** "Reply sent.", the label **Answered**, Abel's name with the answer on Sara's page, and the email "Your question was answered".

Notes:

### 5.7 An admin can review and answer too
- [ ] Done

1. **Window 3:** log out Abel, log in as **Marta**. Look at **Overview**.
2. Press the tile **Assignments awaiting review**. On Samuel's card, press **Accept**.
3. Open the **Questions** tab and reply to Samuel's question.

**You should see:**
- Five tiles with numbers, and "Only the Super Admin sees the activity log." instead of a list.
- Both actions work, and Samuel gets two emails.

Notes:

### 5.8 Overview, students and audit log as super admin
- [ ] Done

1. **Window 1 (you):** **Overview**. Press each of the five tiles, coming back each time.
2. **Students:** in the list at the top right, change **All courses** to **Test course**.
3. **Audit log:** in the first list choose each kind in turn, pressing **Filter** each time: **Course access**, **Staff and roles**, **Content**, **Reviews and replies**, **Accounts and couples**.
4. Set the first list to **All activity**, choose **Marta Test** in the second list, press **Filter**.

**You should see:**
- Each tile opens the matching page, and **Recent activity** has up to six lines.
- Students: only Sara and Samuel, **with** email and phone (admins may see them).
- Audit log: your tests from today under each kind, and in step 4 only Marta's actions.

Notes:

### 5.9 Staff pages on a phone-size screen
- [ ] Done

1. **Window 1 (you):** press **F12**, then **Ctrl+Shift+M**, width `360`. Open **Overview**, **Students** (all three tabs), **Staff**, **Audit log** and **Content**.
2. **Window 3:** log out Marta, log in as **Abel**, and do the same with **Teacher** (all three tabs). In Edge the keys are the same.
3. Repeat at `390`.

**You should see:** nothing cut off. The menu slides sideways, and wide tables slide inside their own box.

Notes:

### 5.10 Deactivate a teacher
- [ ] Done

1. **Window 1 (you):** **Staff** → Abel's row → **Deactivate** → **Yes, deactivate**.
2. **Window 3 (Abel, still logged in):** reload the Teacher page. Then open http://localhost:3030/en/me.

**You should see:** "Staff access removed." and Abel's row is gone. Abel immediately gets "This page is not available for your role", but can still open **My courses** as a normal user.

Notes:

---

## Phase 6: Public pages, texts and deleting an account

### 6.1 Read and approve the texts
- [ ] Done

Do this with the teachers if you can.

1. Read these pages in Amharic, then press **EN** on each and read the English:
   - http://localhost:3030/am
   - http://localhost:3030/am/privacy
   - http://localhost:3030/am/terms
   - http://localhost:3030/am/delete-account
2. Write down each change as: page, old text, new text.
3. Look at the six emails from these tests and read their Amharic too.

**Result to send to Claude:** the list of changes, and the sentence "The privacy policy and the terms are approved" when they are. They are plain-language drafts that no lawyer has checked. Decide whether you want a lawyer to read them.

Notes:

### 6.2 Public pages and links
- [ ] Done

1. **Window 3:** log out. Open http://localhost:3030/am, press **F12**, then **Ctrl+Shift+M**, width `360`.
2. Scroll to the questions and answers near the bottom and tap each question.
3. In the contact section, press the phone number, WhatsApp, Telegram, Instagram, TikTok and the website.
4. At the very bottom (footer), press each round icon, then the privacy, terms and delete-account links.
5. Repeat at `390`.

**You should see:** each question opens and closes, every link opens the **right** Bete Dokimas page, and the phone number is +251961008600.

Notes:

### 6.3 The agreement line when registering
- [ ] Done

1. **Window 3:** open http://localhost:3030/en/register. Find the line above **Create account**.
2. Press **terms of use**, then **privacy policy**.
3. Do the same on http://localhost:3030/am/register.

**You should see:** "By creating an account you agree to the terms of use and the privacy policy." Each link opens in a new tab, so the form is not lost.

Notes:

### 6.4 Read the signed-in pages in Amharic
- [ ] Done

1. **Window 2 (Sara):** press **አማ**. Open **My courses**, Test course and a lesson.
2. **Window 1 (you):** press **አማ**. Open every item in the top menu.

**You should see:** correct Amharic everywhere, no English words left over (except names, email addresses and the short codes in the audit log), and Ethiopian dates. Press **EN** to go back.

Notes:

### 6.5 Staff cannot delete their own account
- [ ] Done

1. **Window 3:** log in as **Marta**. Open http://localhost:3030/en/delete-account.

**You should see:** "Staff accounts cannot be deleted here. Please contact Bete Dokimas: +251961008600" and **no** delete button.

Notes:

### 6.6 A student deletes their account
- [ ] Done

Dawit's account is deleted for good here. Ruth, the partner, must not be affected.

1. **Window 3:** log out Marta, log in as **Dawit**. Open http://localhost:3030/en/courses/test-course and press **Request access**.
2. **Window 1 (you):** **Requests** → **Ruth Test & Dawit Test**, Test course → **Approve both**.
3. **Window 3:** Test course → Lesson one → **Assignment** → attach your small PDF → **Submit**. Then ask any question in **Questions**.
4. Note where the file is, so you can check it later:
   1. **Window 1:** Supabase → **Authentication** (left sidebar) → **Users** → press Dawit's row → copy the **User UID** to Notepad.
   2. On the site: **Content → Test course → Edit**. Copy the long code after `/courses/` in the address. This is the course ID.
   3. Supabase → **Storage → submissions** → the folder with the course ID. Inside is a folder with Dawit's UID.
5. **Window 3 (Dawit):** **My courses** → press **Delete my account** under the couple card → **Delete my account** → **Yes, delete everything**.
6. Try to log in as Dawit.
7. **Window 1:** refresh **Storage**, and look at **Authentication → Users**.
8. **Window 1:** **Audit log** → **Accounts and couples** → **Filter**.
9. **Window 3:** log in as **Ruth**.

**You should see:**
- Step 5: the home page, logged out, with "Your account has been deleted."
- Step 6: "The email or password is incorrect."
- Step 7: Dawit's folder is gone and Dawit is not in the Users list. Sara's and Samuel's folders are still there.
- Step 8: one `account.deleted` line, with a short code instead of a name, and no email.
- Step 9: Ruth still has both courses. The couple card says "Your partner has not joined yet".

Notes:

---

## Intro videos

### 7.1 A paid lesson video cannot be made public
- [ ] Done

1. **Window 3:** log out Ruth, log in as **Marta**. Open **Content → Test course → Edit → Lesson one** and copy the code in **YouTube link or ID**.
2. Go back to the course. In the card **Intro video (public)**, paste it in **Amharic video (YouTube link)** and press **Save**.

**You should see:** "This video is used in a lesson. Lesson videos are only for approved students, so it cannot be public." The public page of Test course shows no video.

Notes:

### 7.2 A public video cannot be used in a lesson
- [ ] Done

1. **Window 3 (Marta):** on **Content**, find a course whose button says **✓ Introduction video** and press that button. Copy the code in its **Intro video (public)** card.
2. Open **Test course → Edit → Lesson two**. Paste it in **YouTube link or ID** and press **Save**.
3. Reload the page.

**You should see:** "This video is a public intro video. Use a different video for the lesson." After the reload, the box is empty again.

Notes:

### 7.3 The Amharic and English videos
- [ ] Done

You need two public YouTube videos that are not used in any lesson. Any two will do.

1. **Window 3 (Marta):** **Test course → Edit → Intro video (public)**. Paste the first video in **Amharic video**, leave **English video** empty, press **Save**.
2. **Window 2 (Sara):** open http://localhost:3030/en/courses/test-course and press the play button.
3. **Window 3:** paste the second video in **English video** and press **Save**.
4. **Window 2:** look at http://localhost:3030/am/courses/test-course, then press **EN**.
5. **Window 3:** empty both boxes and press **Save**.
6. **Window 2:** reload the page.

**You should see:**
- Step 2: the English page plays the Amharic video, because there is no English one yet.
- Step 4: each language plays its own video.
- Step 6: no video and no empty space. Sara does not see an "Add intro video" button.

Notes:

---

## Finish

### 8.1 All the emails
- [ ] Done

In Gmail, find one of each:

- [ ] Confirm your email (test 1.1)
- [ ] Your Bete Dokimas invitation (1.7)
- [ ] Reset your password (1.8)
- [ ] Your course is approved (3.1)
- [ ] Your assignment was reviewed (5.3)
- [ ] Your question was answered (5.6)

**You should see for each one:** it came to the **Inbox**, not Spam; the sender is **Bete Dokimas**; it has both languages.

*Optional:* if you have an Outlook address or an iPhone, register one more test account with that address, approve a course for it, and look at the emails there. Delete that account in 8.2 too.

Notes:

### 8.2 Delete the test accounts
- [ ] Done

Do this **before** 8.3. Accounts must be deleted while the course still exists, or their homework files stay behind in storage.

1. **Window 1 (you):** **Staff** → Marta's row → **Deactivate** → **Yes, deactivate**.
2. In **Window 3**, log in as each of these in turn and delete the account as in 6.6 step 5: **Sara, Samuel, Ruth, Abel, Marta**. (Log Sara out of Window 2 first.)
3. **Window 1:** Supabase → **Storage → submissions**, and **Authentication → Users**.

**You should see:** the Test course folder is gone from **submissions**, and none of the six test people are in **Users**.

Notes:

### 8.3 Delete the test course, instructor and type
- [ ] Done

1. **Window 1 (you):** **Content** → **Test type** → **Edit**. Look at the **Delete** section.
2. **Content → Instructors → Test teacher**. Look at the **Delete** section.
3. **Content → Test course → Edit**. Look at the **Delete** section. Press the **Published** switch (top right) so it says **Draft**, then press **Delete this course** → **Yes, delete**.
4. Open **Test teacher** again → **Delete this instructor** → **Yes, delete**.
5. Open **Test type** again → **Edit** → **Delete this course type** → **Yes, delete**.
6. Supabase → **Storage**: look in **public-media → courses**, **public-media → instructors** and **lesson-files**.

**You should see:**
- Steps 1 and 2: no delete button, only "This course type has 1 courses. Move or delete them first." and the similar line for the instructor.
- Step 3: while it is published, "Move it back to draft before deleting it." Then "Deleted."
- Steps 4 and 5: "Deleted."
- Step 6: the cover, the instructor photo and Lesson one's files are gone.

Notes:

### 8.4 Clean up your computer
- [ ] Done

1. Delete the folder **bete-test-files** from your desktop.
2. Open `.env.local` and make sure the `RESEND_API_KEY=` line has **no** `#` in front (test 3.3).

Notes:

---

## Send the results

Copy this, fill it in, and paste it to Claude in the chat, with screenshots of anything that looked wrong:

```
Phase 1:       all OK / problems in:
Phase 2:       all OK / problems in:
Phase 3:       all OK / problems in:
Phase 4:       all OK / problems in:
Phase 5:       all OK / problems in:
Phase 6:       all OK / problems in:
Intro videos:  all OK / problems in:
Finish:        all OK / problems in:
Text changes:
Privacy policy and terms approved: yes / not yet
```

Claude fixes the problems, then you repeat only those tests. After that we are ready to deploy.

---

## Not now: tests that need the live site

These cannot be done on your computer. We do them in Phase 7, after the deploy:

- [ ] The main path of every role on a real Android phone and a real iPhone, over mobile data (`docs/REGRESSION_TEST_PLAN.md`)
- [ ] Video playback on both phones
- [ ] The site running on the server's Node 20
- [ ] Email buttons leading to https://learn.betedokimas.com
- [ ] The preview picture when a course link is shared in Telegram and WhatsApp
- [ ] Speed test (Lighthouse) on the live site
- [ ] Optional: the site read aloud by a screen reader (TalkBack on Android, VoiceOver on iPhone)
- [ ] Before opening to the public: the sample content and all remaining test accounts removed, and search engines allowed

One thing has no test here: the page that says "Something went wrong" when a signed-in page fails. There is no safe way to make a page fail on purpose. It was checked during Phase 6 with a temporary broken page, signed out.
