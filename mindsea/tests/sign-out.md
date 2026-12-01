# Sign out: keep a copy or delete

**Rule:** Sign out never acts right away. It asks "Keep a copy of your maps in this browser?" with **Keep a copy** (default, focused), **Delete from this browser**, and **Cancel**. Keep leaves the account copy (`mindsea:v1:u:<uid>`) in browser storage. Delete removes it, but is blocked if any map hasn't reached the server yet. Guest maps (`mindsea:v1`) are never touched. There is no checkbox. Signing out shows no toast: the Sign in button in the top bar is the sign.

Run [sign-out.test.js](sign-out.test.js) to check cases 1–4. Cases 2–4 need you to be signed in; signed out, they're reported as SKIP. The script never actually signs you out. Check 5–9 by hand.

| # | Do | Expected |
|---|---|---|
| 1 | Open Sync | No checkbox; a hidden "signout" step with Keep a copy, Delete from this browser, Cancel |
| 2 | Signed in: click Sign out | Title "Sign out"; the prompt shows; "Sync is on" step hidden; Keep a copy has focus |
| 3 | Click Cancel | Back to "Sync is on"; still signed in |
| 4 | Click Sign out, close the modal, reopen Sync | Shows "Sync is on", not the prompt |
| 5 | Sign out → Keep a copy | Signed out; no toast; `mindsea:v1:u:<uid>` still in storage (unsynced changes upload at next sign-in) |
| 6 | Sign in again after 5 | Maps show at once from the kept copy, then sync |
| 7 | Sign out → Delete from this browser | Signed out; no toast; `mindsea:v1:u:<uid>` gone |
| 8 | Offline, edit a map, Sign out → Delete | Blocked with "…would lose them… or choose Keep a copy."; still signed in; prompt still shown |
| 8b | After 8, Sync status changes (e.g. back online) | Prompt stays up until Keep, Delete, Cancel or Close |
| 9 | After 5 or 7 | Sign-out never removes `mindsea:v1`; the browser drops back to guest maps (a blank map if signing in had moved them into the account) |

## Account menu

**Rule:** Signed out, the top bar shows **Sign in** (opens the sign-in dialog) and no Account button. Signed in, Sign in is replaced by **Account ▾** (a person icon on narrow screens, ≤640px, accessible name "Account"). There is no separate sync button once you're signed in: sync status lives in the Account menu. The menu shows the full email, the sync status and **Sign out** (no Sync now: sync runs by itself), which opens the keep-or-delete prompt above.

The script checks A1–A5. A5 checks the layout for the window's current width, so run it once wide and once at phone width.

| # | Do | Expected |
|---|---|---|
| A1 | Signed out | No Account button; Sign in visible and opens the sign-in dialog |
| A2 | Signed in | Account button visible, named "Account", `aria-haspopup="menu"` |
| A3 | Click Account, ArrowDown, Escape | Menu opens with focus on Sign out (its only item; no Sync now); full email (not cut off), status with dot; ArrowDown stays on Sign out; Esc closes and focus returns to Account; menu inside the screen |
| A4 | Account → Sign out, then Cancel | Menu closes; keep-or-delete prompt opens with Keep focused; Cancel leaves you signed in |
| A5 | Wide / narrow | Account sits at the right end, just before **?** (on phones they end the wrapped last row); no Sign in / sync status button. Wide: "Account ▾". Narrow: person icon, label hidden |
| A6 | By hand, on a phone | Icon is easy to tap; menu fits the screen; long emails wrap |

## Running the script
1. Serve the repo: `python3 -m http.server 8000`, then open `http://localhost:8000/mindsea/`.
2. Open DevTools → Console, paste the contents of `sign-out.test.js`, press Enter.
3. It prints PASS / FAIL / SKIP for each case, then a summary. Results are also kept in `window.signOutResults`.
