# Phase 0 report: Foundation

Status: **complete.** Steps 1 to 10 are built and tested locally, and the Supabase project is connected. Pushed after your OK on 2026-12-09.

## What changed

- **Project docs:** CLAUDE.md, docs/decisions.md, docs/PLAN.md (v2), the prototype moved to docs/prototype/, and the brief updated.
- **Scaffold:**
  - Next.js 16.5.1 (needs Node 20.9 or later, so it runs on the VPS), React 19.3, TypeScript 5.9 (strict), Tailwind 4, ESLint 9, Vitest 4.
  - Every version is pinned exactly.
  - Next 16 renamed `middleware.ts` to `proxy.ts`; ours is `src/proxy.ts`.
- **Languages:**
  - Amharic (default) and English under `/am` and `/en`. `/` sends visitors to `/am`.
  - The 257 prototype strings were copied over exactly, grouped by screen. Translation keys are type-checked.
- **Design system:**
  - Brand colours, Poppins and Noto Sans Ethiopic (self-hosted), the kaba band, the vine ornament, and the prototype's 26 icons.
  - Base components: Button, Card, Badge, TextField, Tabs, EmptyState and Toast.
  - A development-only review page at `/am/dev/ui` (returns 404 in production).
- **Dates:**
  - `src/lib/ethiopianCalendar.ts`, ported from the prototype's `toEth`, plus `formatDate.ts`.
  - Amharic shows the Ethiopian date; English shows Gregorian · Ethiopian. Always in Addis Ababa time.
- **YouTube:** link-to-ID parser.
- **Supabase wiring:**
  - Browser, server and service-role clients in the couples-platform style.
  - The proxy refreshes the session only for signed-in visitors, and leaves `/auth/` links alone.
  - Nothing calls Supabase yet.
- **Placeholder home page** (hidden from search engines), a translated 404 page, a basic manifest, and icons.
- **Scripts:**
  - `npm run dev:phone`: dev server reachable over Wi-Fi.
  - `npm run shots`: screenshots at 360, 390 and 1280 px, with a warning on sideways overflow.
  - `scripts/make-icons.mjs`: regenerates the icons from a logo file.
- **Local port is 3030.** Port 3000 is used by Docker and 3100 by another Node app on your computer.

## SQL to run

None in this phase.

## What was tested

- **56 unit tests pass.**
  - The calendar is checked on every day from 1900 to 2100: round trips, and each day follows the previous one correctly through Pagume 5 and 6.
  - Known dates: New Year on 11 or 12 September, Genna, Adwa, and a Gregorian leap day.
  - Time zone edge cases (22:30 UTC on 10 September is already Meskerem 1 in Addis).
  - The tests pass with the computer's clock set to Addis, to UTC (like the server) and to Los Angeles.
- **The calendar matches the couples platform's converter**, which uses a different method, on all 73,414 days from 1900 to 2100.
- **Message files:** Amharic and English have the same keys and the same placeholders, and no empty strings.
- **Type check, lint and production build** pass.
- **Production server:** `/` redirects to `/am`, both languages return 200, unknown pages return a real 404 in the right language, the dev page is hidden, and search engines are told not to index.
- **Screenshots at 360, 390 and 1280 px:** no sideways overflow. One overflow on the dev page was found and fixed: the tab row in a grid.
- **Wi-Fi address:** the dev server answers at `http://192.168.1.2:3030` from this computer.
- **Supabase connection (2026-12-09):** `.env.local` holds the project URL and the publishable key (the secret key is empty for now). Supabase Auth answers HTTP 200 with that key, email confirmation is on, the dev server reloaded the settings, and pages still load when a login cookie is present (the session-refresh path runs).
## What was NOT tested

- **On a real phone.** Real phones are tested from Phase 7, on the live site (decision 12).
- **Logging in.** There are no tables, users or login pages yet, so a real login and session refresh come in Phase 1.
- **A build on Node 20.** The build ran on Node 24 here. Node 20 compatibility is declared but only proven on the VPS in Phase 7.
- **iPhone Safari and Firefox.** Only Edge (Chromium) was used for screenshots.

## Choices I made that you may want to know about

- **Tailwind 4**, not 3 as in your other repos. It is the version that matches Next 16. Colours are defined in `src/app/globals.css`, not in `tailwind.config.ts`.
- **ESLint 9** is marked "no longer supported" by its authors. It is only a development tool and never runs on the server. I'll try ESLint 10 once Next's lint rules support it.
- **The logo** in the header, footer and hero is the confirmed file in `brand/`, shown whole.
- **The emblem** (`brand/emblem.png`) was cut from that logo by `scripts/make-emblem.mjs`: the part above the name, unchanged, centred on the logo's own navy. The favicon, Apple icon and app icons now use it, because the name is unreadable at 48 px.

## Texts to review (Amharic especially)

These five strings were rewritten because the prototype's version talked about the demo:

| Key | Amharic | English |
|---|---|---|
| auth.partnerCodeHint | እጮኛዎ ቀድሞ ከተመዘገበ ኮዱን በዳሽቦርዱ ላይ ያገኘዋል። | If your partner registered first, they will find the code on their dashboard. |
| auth.loginErr | ኢሜይሉ ወይም የይለፍ ቃሉ ትክክል አይደለም። | The email or password is incorrect. |
| access.denyRoleD | ይህን ገጽ የማየት ፈቃድ የለዎትም። | You do not have permission to view this page. |
| toast.toastApproved | ተፈቅዷል። የማሳወቂያ ኢሜይል ተልኳል። | Approved. A notification email has been sent. |
| toast.toastStaffAdded | ሠራተኛ ታክሏል። የግብዣ ኢሜይል ተልኳል። | Staff member added. An invite email has been sent. |

These four strings are new:

| Key | Amharic | English |
|---|---|---|
| landing.comingSoonTitle | በቅርቡ ይጠብቁን | Coming soon |
| landing.comingSoonD | የትምህርት መድረኩ በዝግጅት ላይ ነው። በቅርቡ እዚህ ይከፈታል። | The learning platform is being prepared and will open here soon. |
| course.doneOf | ከ{total} ትምህርቶች {done} ተጠናቀዋል | {done} of {total} lessons done |
| common.languageLabel | ቋንቋ | Language |

## What to check in Chrome

Real phones are tested from Phase 7, on the live site (decision 12). Until then, use Chrome's phone view.

1. Make sure the dev server is running. Claude usually starts it; to start it yourself, run `npm run dev` in the project folder.
2. In Chrome, open `http://localhost:3030`.
3. Press **F12** to open DevTools, then **Ctrl+Shift+M** to switch to phone view. In the bar at the top, choose a phone, or type a width of **360**, then **390**.
4. Check that:
   - the page opens in Amharic;
   - the **EN** button switches to English and **አማ** switches back;
   - the Amharic text looks right;
   - nothing is cut off or scrolls sideways.
5. Open `http://localhost:3030/am/dev/ui` and look at the buttons, badges, form, tabs (drag them sideways) and dates. Click **ያስገቡ** (Submit); a message should appear at the bottom.
6. Look at the browser tab: the small icon should now be the emblem (crowns under the dome). If it still shows the old icon, press Ctrl+F5.
