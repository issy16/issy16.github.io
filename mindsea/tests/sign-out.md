# Sign out: at once, nothing left behind

**Rule:** Sign out acts right away: no popup, no question, no toast. Edits and deletions the server doesn't have yet are sent first. Then the account's copy (`mindsea:v1:u:<uid>`) and the session are removed from this browser, and it goes back to the maps made while signed out (`mindsea:v1`, never touched; see [sign-in-guest.md](sign-in-guest.md)) or a blank map. The account's maps stay in the account. All that's left about the account here is whether it has seen the tour (`mindsea:tour:<uid>`, no map text or email).

**When something can't be sent** (offline, or the server doesn't answer within 8 seconds), the first click doesn't sign out. A toast says "1 change hasn't synced yet. Sign out again to lose it." Clicking again within 30 seconds signs out without it. If sending takes a moment, the toast says "Signing out…".

**Other tabs** of the same account sign out too and remove their copy. A tab with its own unsent changes keeps the copy, so they upload at the next sign-in.

**Only this browser** signs out (other tabs here follow, as above). Other devices stay signed in, and AI apps connected in Account › Connected apps stay connected: they end only by Disconnect there or by deleting the account.

A session that ends without pressing Sign out (expired, or ended from another device) leaves the copy in the browser for the next sign-in.

Run [sign-out.test.js](sign-out.test.js) **signed out** on http://localhost:8000/mindsea/. It uses a fake server and account in memory, never touches a real one, and restores browser storage and reloads when done. Check 9–11 by hand.

| # | Do | Expected |
|---|---|---|
| 1 | Load the page | No sign-out popup anywhere |
| 2 | Signed in, all synced: Account → Sign out | Signed out at once; no popup, no toast; Sign in is back and has focus |
| 2b | After 2 | The server is asked to end this browser's session only, not every session of the account |
| 3 | After 2 | `mindsea:v1:u:<uid>`, the saved session and the active-account mark are gone; the signed-out maps are as they were and on screen |
| 4 | Edit a map, Sign out right away | The edit reaches the server, then the copy is removed |
| 5 | Offline, edit a map, Sign out | Still signed in; copy kept; the toast above |
| 6 | Sign out again after 5 | Signed out; copy gone |
| 6b | More than 30 seconds between 5 and 6 | Asks again |
| 7 | Server can't be reached for the sign-out itself | Signed out here anyway; the saved session is gone, so a reload doesn't sign back in |
| 8 | Another tab signs out | This one signs out too and doesn't write the copy back |
| 8b | The same, with an unsent change in this tab | Signed out; the copy stays, with the change marked to upload |
| 9 | By hand, real account: Sign out, reload | Still signed out; no account maps in the browser |
| 10 | By hand: sign in again | Every map comes back from the account |
| 11 | By hand, two tabs: sign out in one | Both are signed out; no `mindsea:v1:u:…` in storage |

## Account menu

**Rule:** Signed out, the top bar shows **Sign in** (opens the sign-in dialog) and no Account button. Signed in, Sign in is replaced by **Account ▾** (a person icon on narrow screens, ≤640px, accessible name "Account"). There is no separate sync button once you're signed in: sync status lives in the Account menu. The menu shows the full email, the sync status and **Sign out** (no Sync now: sync runs by itself; no line of small text under it), which signs out as above. While this browser still has maps made signed out, "Add N maps from this browser" sits above Sign out (see [sign-in-guest.md](sign-in-guest.md)).

The script checks A1–A5 with the made-up account. A5 checks the layout for the window's current width, so run it once wide and once at phone width.

| # | Do | Expected |
|---|---|---|
| A1 | Signed out | No Account button; Sign in visible and opens the sign-in dialog |
| A2 | Signed in | Account button visible, named "Account", `aria-haspopup="menu"` |
| A3 | Click Account, ArrowDown, Escape | Menu opens with focus on its first item; its items are Connected apps ([oauth-connect.md](oauth-connect.md)), Sign out, then Delete account ([delete-account.md](delete-account.md)); no Sync now; full email (not cut off), status with dot; ArrowDown moves to the next row; Esc closes and focus returns to Account; menu inside the screen |
| A4 | Look at the Sign out item | Just "Sign out": no small text under it |
| A5 | Wide / narrow | Account sits at the right end, just before **?** (on phones they end the wrapped last row); no Sign in / sync status button. Wide: "Account ▾". Narrow: person icon, label hidden |
| A6 | By hand, on a phone | Icon is easy to tap; menu fits the screen; long emails wrap |

## Running the script
1. Serve the repo: `python3 -m http.server 8000`, then open `http://localhost:8000/mindsea/`.
2. Open DevTools → Console, paste the contents of `sign-out.test.js` while signed out, press Enter.
3. It prints PASS / FAIL for each case, then a summary. Results are also kept in `window.signOutResults`.
