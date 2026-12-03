# Tour: when it opens by itself

**Rule:** the tour opens by itself once per person, not once per sign-in. A guest's choice is kept in this browser (`mindsea:tour`). An account's choice is kept on the account (`user_metadata.mindsea_tour`) with a copy in this browser (`mindsea:tour:<uid>`), so it holds offline. **Done** and **Skipped** are recorded separately and both stop it opening by itself. Leaving halfway records **part** and the step: it doesn't reopen by itself, but **? → Resume tour** picks it up. **? → Take the tour** always works.

The decision runs once at load, after Mindsea knows whether it is restoring a session or opening as a guest (it waits up to 4 s for sync). Signing in mid-tour (Google or email link reloads the page) resumes at the same card, unless the account already finished or skipped it.

Run [tour-first-run.test.js](tour-first-run.test.js) to check every case below. It uses fake account ids (`test-tour-*`) and puts this browser's tour records back afterwards.

| # | Who | State | Expected |
|---|---|---|---|
| 1 | Guest, first visit | no record | Opens |
| 2 | Guest | finished | Doesn't open |
| 3 | Guest | skipped | Doesn't open |
| 4 | Guest | left halfway | Doesn't open; Help button reads **Resume tour** |
| 5 | Account, first time | no record | Opens |
| 6 | Account | signed in mid-tour, came back from sign-in | Resumes at the same card |
| 7 | Account | already finished, came back from sign-in mid-tour | Doesn't open |
| 8 | Guest | presses Skip tour | Browser records `skipped` at once (offline too) |
| 9 | Guest who just skipped | signs up / in | Account records `skipped`, doesn't open |
| 10 | Second account in the same browser | signs in | Uses its own history (no record → would open) |
| 11 | Same account, new device | account says done | Doesn't open |
| 12 | Tour open by itself | account that already did it signs in | Tour closes |
| 13 | Tour opened from Help | account that already did it signs in | Tour stays open |
| 14 | Guest who finished | ? → Take the tour | Opens at card 1 |
| 15 | Left halfway on card 3 | ? → Resume tour | Opens at card 3 |
| 16 | Finished, then replays and skips | | Record stays `done` |
| 17 | Old browser flag `'1'` | | Read as done |
| 18 | Old browser flag `'1'`, any account signs in (even restored, not from guest) | | Account records done (the old flag covered every account in this browser) |

Regression path to run by hand on the live site: open as a guest → Skip tour → sign up → sign out → sign back in → open Mindsea on a phone with the same account. The tour shows only at the first step, and ? → Take the tour works on both devices.

## Running the script
1. Serve the repo: `python3 -m http.server 8000`, then open `http://127.0.0.1:8000/mindsea/` as a guest (the script stops if you're signed in, so it never writes to a real account).
2. Open DevTools → Console, paste the contents of `tour-first-run.test.js`, press Enter.
3. It prints PASS / FAIL for each case, then a summary. Results are also kept in `window.tourFirstRunResults`.
