# Signing in, Terms and Privacy Policy

**Sign-in dialog:** One dialog for new and returning people, "Sign in". It offers Google, lists what is stored and who can see it, says that signing in means agreeing to the Terms, and links to both policies (new tab). **Continue without an account** closes it.

**Email sign-in is hidden** until the site has its own domain and custom SMTP: Supabase's built-in sender only reaches the project's own team. The domain is issy16.com (Cloudflare). It receives mail only, through Email Routing; sending needs an SMTP provider set up in Supabase first. Then set `EMAIL_SIGN_IN` to `true` in `index.html`.

**Agreeing:** Continuing from the dialog leaves a mark in the browser (`mindsea:agreed`). Once signed in, two rows go to `policy_acceptances` ([migration](../../supabase/migrations/20261217130000_policy_acceptances.sql)): Terms accepted, Privacy Policy acknowledged. The server fills in who and when. If that fails, the mark stays and the next visit tries again. An account with no row for the current Terms (for example, one that was already signed in) is asked once per visit: "Terms and privacy", with **Agree** and **Sign out**. Esc closes it until the next visit. It never opens over an edit or another popup, and "Add your maps?" waits for it.

**Pages:** [privacy/](../privacy/index.html) and [terms/](../terms/index.html), each in English and Traditional Chinese, readable without signing in, linked from the dialogs and **?**.

**The version** is the date on both pages and `TERMS` in `index.html`; all three must match. Change it only when what people agree to changes: a new date asks every account again.

## Before this goes live
The operator (Isabel Chen) and contact (privacy@issy16.com) are filled in. On the day it goes live, set the date on both pages and `TERMS` in `index.html` to that day. Case 9 reports TODO if a placeholder (`data-fill`) or draft notice (`data-draft`) is ever added back.

Run [sign-in-policies.test.js](sign-in-policies.test.js) **signed out** on http://localhost:8000/mindsea/. It uses a fake server in memory, and restores browser storage and reloads when done. Check 10–12 by hand.

| # | Do | Expected |
|---|---|---|
| 1 | Open Sign in | The dialog above; focus on Continue with Google; links to both policies |
| 2 | Look for email sign-in | Hidden |
| 3 | Continue with Google | The mark is left, then Google opens |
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
| 9 | Open both pages | Both languages; the date matches `TERMS`; links between them work; no placeholders left |
| 9b | Read the privacy page's AI part | Search is open to try-out visitors; it sends the question and ideas to Voyage AI, which may train on them; Voyage is listed among the companies and under how long it is kept; both languages |
| 9c | Read the privacy page's company list | Cloudflare and GitHub both host the site and see visitors' IP addresses (mindsea.issy16.com is on Cloudflare); both languages |
| 10 | By hand: sign in with Google on the live site | Rows appear in `policy_acceptances` with the right time |
| 11 | By hand: cancel at Google | Back on the page, signed out, maps unchanged |
| 12 | By hand, phone width | Dialogs and both pages fit, nothing scrolls sideways |
