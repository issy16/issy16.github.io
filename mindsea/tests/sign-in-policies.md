# Signing in, Terms and Privacy Policy

**Sign-in dialog:** the usual two screens. The header's Sign in opens **Sign in** ("Sign in with Google", "New to Mindsea? Create an account"); the link switches to **Create an account** ("Sign up with Google", "Already have an account? Sign in") and back. Both go through the same Google sign-in, so a new Google account gets a Mindsea account from either screen and an existing one just signs in. Both say "By continuing, you agree to the Terms and acknowledge the Privacy Policy", with links (new tab). What is stored and who can see it is left to the Privacy Policy, with no separate list in the dialog. **Continue without an account** closes it.

**Email sign-in is hidden** until the site has its own domain and custom SMTP: Supabase's built-in sender only reaches the project's own team. The domain is issy16.com (Cloudflare). It receives mail only, through Email Routing; sending needs an SMTP provider set up in Supabase first. Then set `EMAIL_SIGN_IN` to `true` in `index.html`.

**Agreeing:** Continuing from the dialog leaves a mark in the browser (`mindsea:agreed`). Once signed in, two rows go to `policy_acceptances` ([migration](../../supabase/migrations/20261217130000_policy_acceptances.sql), [version number](../../supabase/migrations/20261219120000_policy_doc_version.sql)): Terms accepted (`version` = the Terms date), Privacy Policy acknowledged (`version` = its effective date, `doc_version` = its number, e.g. `0.0.1`). Rows from before the number have `doc_version` empty and are left as they are. The server fills in who and when. If that fails, the mark stays and the next visit tries again. An account with no row for the current Terms (for example, one that was already signed in) is asked once per visit: "Terms and privacy", with **Agree** and **Sign out**. Esc closes it until the next visit. It never opens over an edit or another popup, and "Add your maps?" waits for it.

**Pages:** [privacy/](../privacy/index.html) and [terms/](../terms/index.html), each in English and Traditional Chinese, readable without signing in, linked from the dialogs and **?**.

**Versions.** The Terms version is the date on terms/ and `TERMS` in `index.html`; they must match. Change it only when what people agree to changes: a new date asks every account again. The Privacy Policy shows "Version 0.0.1 · Effective <date>"; both come from `PRIVACY` in `index.html` and must match the page. A new privacy version asks no one again: an editorial change just gets a new number. A change to what is collected, why, or who receives it also needs a new `TERMS` date, because the policy promises signed-in people will be asked to review such a change.

**Order when publishing a privacy version:** run the `doc_version` migration first (the page sends that column; without it every agreement fails to save), then set `PRIVACY.effective` to the publication day and put the same date on the page (both languages). If publishing slips past that date, move all three to the new day.

## Before this goes live
The operator (Isabel Chen) and contact (privacy@issy16.com) are filled in. Terms first went live 2026-12-18; the current version is 2026-12-20 (`TERMS`), re-issued with Privacy Policy 0.0.1 (`PRIVACY.effective` 2026-12-20) so every signed-in account is asked once. Case 9 reports TODO if a placeholder (`data-fill`) or draft notice (`data-draft`) is ever added back.

Run [sign-in-policies.test.js](sign-in-policies.test.js) **signed out** on http://localhost:8000/mindsea/. It uses a fake server in memory, and restores browser storage and reloads when done. Check 10–12 by hand.

| # | Do | Expected |
|---|---|---|
| 1a | Click Sign in in the header | Sign in, Sign in with Google, "New to Mindsea? Create an account" |
| 1b | Click the link, then again | Create an account, Sign up with Google, "Already have an account? Sign in"; focus on the Google button; back to Sign in |
| 1 | Open the dialog | Sign in; no "Your data" list; focus on Sign in with Google; links to both policies |
| 2 | Look for email sign-in | Hidden |
| 3 | Sign in with Google | The mark is left, then Google opens |
| 3b | Continue without an account | Closes; nothing else changes |
| 4 | Come back signed in | The two rows are sent, without user or time; no question; mark gone |
| 5 | The same, but saving fails | No question; the mark stays |
| 6 | Already signed in, no row | "Terms and privacy" opens once; Esc closes it; the next pull doesn't reopen it |
| 6b | Agree, and saving fails | Stays open and says so |
| 6c | Agree | Two rows sent; closes |
| 7 | A row for this version, or a later one | No question |
| 7b | A row for an older version | Asks |
| 7c | The table can't be read | No question |
| 8 | Maps made while signed out, and no row | Terms first; "Add your maps?" after Agree |
| 9 | Open both pages | Both languages; terms/ date matches `TERMS`; privacy/ version and effective date match `PRIVACY`; links between them work; no placeholders left |
| 9a | Read the privacy page's headings | The twelve numbered sections (Introduction and Scope … Contact Information), the same in both languages |
| 9b | Read the privacy page's AI part | Search is open to try-out visitors; it sends the question and ideas to Voyage AI (MongoDB), which may use them to improve its models and can't give them back; both languages |
| 9c | Read the privacy page's provider list | Cloudflare hosts mindsea.issy16.com and GitHub hosts issy16.github.io; both languages |
| 9d | Read the privacy page's security and rights parts | Administrative access is limited to operation, maintenance, support, security and legal duties; user content is not end-to-end encrypted; the MCP connector is covered; accounts can be deleted with “Delete account” in the Account menu; try-out records are deleted after 90 days; both languages |
| 10 | By hand: sign in with Google on the live site | Rows appear in `policy_acceptances` with the right time |
| 11 | By hand: cancel at Google | Back on the page, signed out, maps unchanged |
| 12 | By hand, phone width | Dialogs and both pages fit, nothing scrolls sideways |
