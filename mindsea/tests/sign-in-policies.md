# Signing in, Terms and Privacy Policy

**Sign-in dialog:** the usual two screens. The header's Sign in opens **Sign in** ("Sign in with Google", "New to Mindsea? Create an account"); the link switches to **Create an account** ("Sign up with Google", "Already have an account? Sign in") and back. Both go through the same Google sign-in, so a new Google account gets a Mindsea account from either screen and an existing one just signs in. Both say "By continuing, you agree to the Terms and acknowledge the Privacy Policy", with links (new tab). What is stored and who can see it is left to the Privacy Policy, with no separate list in the dialog. **Continue without an account** closes it.

**Email sign-in is hidden** until the site has its own domain and custom SMTP: Supabase's built-in sender only reaches the project's own team. The domain is issy16.com (Cloudflare). It receives mail only, through Email Routing; sending needs an SMTP provider set up in Supabase first. Then set `EMAIL_SIGN_IN` to `true` in `index.html`.

**Versions and what each asks:** the Terms of Service and the Privacy Policy have their own versions in `public.legal_documents` ([migration](../../supabase/migrations/20261220120000_legal_documents.sql)); every published version stays there. Each says what it asks of signed-in people: **accept** (Terms: required), **acknowledge** (Privacy Policy: a notice, and not consent to any processing; features that need consent ask for it themselves, like the AI and Search notices), or **none** (an editorial change: nobody is asked). `legal_pending()` returns what the signed-in account still has to do, one row per document; it is checked on every sign-in and restored session, before the first upload.

**Agreeing at sign-in:** continuing from the sign-in dialog leaves a mark in the browser (`mindsea:agreed`). Once signed in, the newest version of each pending document is recorded in `policy_acceptances`: Terms `accepted`, Privacy Policy `acknowledged` (with its number in `doc_version`). The server fills in who and when, and refuses a version that was never published. If saving fails, the question opens and says so.

**Updates:** a pending Terms version opens "Terms of Service update" (or "Terms and Privacy update" when both are pending): what changed, links to the documents, the effective date, **Accept & Continue** and **Sign out**, plus links to save all maps, delete the account, or email. It can't be dismissed. Until it is accepted, changes stay in this browser and the question comes back; the server also refuses map writes (insert and update) until then, so the page can't be bypassed. Reading maps, saving them as files and deleting the account still work. Declining (Sign out) changes no map. A pending Privacy Policy alone opens "Privacy Policy update" with **Acknowledge & Continue**: uploads go on, Esc closes it until the next visit. If a newer version is published while the dialog is open, accepting records what was shown and the dialog then shows the newest one. "Add your maps?" waits for it.

**Pages:** [privacy/](../privacy/index.html) and [terms/](../terms/index.html), each in English and Traditional Chinese, readable without signing in, linked from the dialogs and **?**.

**Publishing a version:** insert its row in `legal_documents` (with `update_action` and a one- or two-sentence `summary`) and deploy the page with the same date (and number, for the Privacy Policy) at the same time; `TERMS` and `PRIVACY` in `index.html` must match the pages (case 9). Choose **none** for clarifications and formatting, **acknowledge** when a privacy change affects what is collected, why, or who receives it, **accept** when what people agree to in the Terms changes.

The server rules are checked by [supabase/tests/legal.sql](../../supabase/tests/legal.sql) (run on the live project; everything in it is rolled back).

## Before this goes live
The operator (Isabel Chen) and contact (privacy@issy16.com) are filled in. Terms first went live 2026-12-18; the current version is 2026-12-20 (`TERMS`), re-issued with Privacy Policy 0.0.1 (`PRIVACY.effective` 2026-12-20) so every signed-in account is asked once. Privacy Policy 0.0.2 (2026-12-21, acknowledge) covers the hosted Mindsea connector ([oauth-connect.md](oauth-connect.md)). Privacy Policy 0.0.3 (2026-12-23, acknowledge) takes out GitHub, which no longer hosts Mindsea. Case 9 reports TODO if a placeholder (`data-fill`) or draft notice (`data-draft`) is ever added back.

Run [sign-in-policies.test.js](sign-in-policies.test.js) **signed out** on http://localhost:8000/mindsea/. It uses a fake server in memory, and restores browser storage and reloads when done. Check 10–12 by hand.

| # | Do | Expected |
|---|---|---|
| 1a | Click Sign in in the header | Sign in, Sign in with Google, "New to Mindsea? Create an account" |
| 1b | Click the link, then again | Create an account, Sign up with Google, "Already have an account? Sign in"; focus on the Google button; back to Sign in |
| 1 | Open the dialog | Sign in; no "Your data" list; focus on Sign in with Google; links to both policies |
| 2 | Look for email sign-in | Hidden |
| 3 | Sign in with Google | The mark is left, then Google opens |
| 3b | Continue without an account | Closes; nothing else changes |
| 4 | New account, back from signing in | The newest Terms and Privacy versions are recorded, without user or time; no question; mark gone |
| 5 | The same, but saving fails | The question opens and says so; the mark stays; uploads wait |
| 6 | Returning account with older Terms and Privacy rows (Terms since changed only editorially) | "Privacy Policy update", Acknowledge & Continue, "Effective 23 December 2026", what changed, a link, "not consent"; uploads not held |
| 6a | Edit while it is open | The change uploads |
| 6b | Esc | Closes until the next visit |
| 6c | Acknowledge | Only the privacy row, with its number; closes |
| 7 | Up to date | No question |
| 7b | Minor versions of both published since | No question |
| 7c | The check can't be read | No question, nothing held (the server still guards) |
| 8 | A Terms version to accept | "Terms of Service update", Accept & Continue, Sign out, the date, what changed, a link; save, delete and email links |
| 8a | Esc, click outside | Stays open |
| 8b | Edit | Nothing uploads; the change waits here; the question comes back |
| 8c | Accept, saving fails | Stays open, says so, still held |
| 8d | Accept | The Terms row is recorded; closes; the waiting change uploads |
| 8e | Terms and Privacy both pending | "Terms and Privacy update", both links; accepting records both |
| 8f | A newer version published while it was open | Stays open with the newest version and says so |
| 8g | Accept again | Closes |
| 8h | Sign out instead | Signs out; nothing recorded; no map written or deleted |
| 8i | Maps made while signed out, new account without the mark | Terms first; "Add your maps?" after Accept |
| 9 | Open both pages | Both languages; terms/ date matches `TERMS`; privacy/ version and effective date match `PRIVACY`; links between them work; no placeholders left |
| 9a | Read the privacy page's headings | The twelve numbered sections (Introduction and Scope … Contact Information), the same in both languages |
| 9b | Read the privacy page's AI part | Search is open to try-out visitors; it sends the question and ideas to Voyage AI (MongoDB), which may use them to improve its models and can't give them back; both languages |
| 9c | Read the privacy page's provider list | Cloudflare hosts mindsea.issy16.com; GitHub isn't mentioned; both languages |
| 9d | Read the privacy page's security and rights parts | Administrative access is limited to operation, maintenance, support, security and legal duties; user content is not end-to-end encrypted; the MCP connector is covered; accounts can be deleted with “Delete account” in the Account menu; try-out records are deleted after 90 days; both languages |
| 10 | By hand: sign in with Google on the live site | Rows appear in `policy_acceptances` with the right time; `supabase/tests/legal.sql` passes |
| 11 | By hand: cancel at Google | Back on the page, signed out, maps unchanged |
| 12 | By hand, phone width | Dialogs and both pages fit, nothing scrolls sideways |
