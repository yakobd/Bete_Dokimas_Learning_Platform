# Auth email templates

Paste these into Supabase: **Authentication → Emails → Templates**. Each email is one bilingual message, Amharic first.

| Supabase template | Subject | Body (paste the whole file) |
|---|---|---|
| Confirm signup | `ኢሜይልዎን ያረጋግጡ · Confirm your email` | `confirm-signup.html` |
| Invite user | `የቤተ ዶኪማስ ግብዣ · Your Bete Dokimas invitation` | `invite.html` |
| Reset Password | `የይለፍ ቃል ዳግም ማስጀመሪያ · Reset your password` | `reset-password.html` |

Leave the other templates (Magic Link, Change Email Address, Reauthentication) as they are. The app does not use them.

## Why the links look like this

Each button links straight to our own page:

```
{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&lang=am
```

and not to Supabase's `{{ .ConfirmationURL }}`. Email security scanners open links before people do. Supabase's own link uses up the one-time code on that first visit, so the real person then sees "link expired". Our page uses the code only when the person presses its button. This is the lesson from the couples platform.

`lang=am` or `lang=en` opens the page in the language of the button the person pressed. `{{ .SiteURL }}` is the Site URL set in Authentication → URL Configuration: `http://localhost:3030` for now, and `https://learn.betedokimas.com` from Phase 7.
