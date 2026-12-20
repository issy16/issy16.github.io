# Sign in: maps made while signed out stay until you add them

**Rule:** Signing in never deletes this browser's signed-out (guest) maps, and never uploads them without asking. After sign-in and the first successful pull, if there are guest maps, a popup "Add your maps?" names them (newest first, up to 5, then "and N more") and the account's email. Untouched blank and sample maps don't count.

- **Add N maps** copies them into the account next to the maps it has. Nothing is replaced: if the account already uses that map's id for a different map, or deleted it, the guest map goes in under a new id; if the same map is already there, it isn't doubled. The guest copy (`mindsea:v1`) is removed only once the server has the map. If the upload fails, the maps wait in the account's copy like any unsent change, and the guest copies stay until it works.
- **Keep in this browser** (also Esc, or a click outside) changes nothing. The maps are there again after signing out, and the Account menu keeps offering "Add N maps from this browser".

The popup opens by itself once per sign-in, not on a reload while signed in. If the account can't be reached, it waits for the first pull that works. The sign-in dialog says: "Maps already in this browser stay here. After you sign in, you can add them to your account."

Run [sign-in-guest.test.js](sign-in-guest.test.js) **signed out** on http://localhost:8000/mindsea/. It uses a fake server in memory, never touches Supabase, and restores browser storage and reloads when done. Check 17 and 18 by hand.

| # | Do | Expected |
|---|---|---|
| 1 | Signed out with a written map, a trip map and a blank; sign in | All three are still in `mindsea:v1` |
| 2 | First pull finishes | Popup lists the two real maps and the account's email; button says "Add 2 maps" |
| 3 | Before answering | No guest map is uploaded or in the account |
| 4 | Keep in this browser, then pull again | Closed, not asked again; nothing uploaded or removed |
| 5 | Open the Account menu | "Add 2 maps from this browser"; it opens the same popup |
| 6 | Add | Both are in the account and on the server; the account's own maps are unchanged |
| 7 | After 6 | Only the blank is left in `mindsea:v1` |
| 8 | Sign out after 6 | The added maps aren't shown |
| 9 | The account has another map with the same id, and has deleted the other id | Both are added under new ids; the account's map is unchanged; the deleted one stays deleted |
| 10 | The same map is already in the account | Not doubled; the guest copy goes |
| 11 | The connection drops during Add | Guest copies stay; the maps wait to upload |
| 12 | Back online after 11 | Uploaded once; the guest copies go |
| 13 | The account can't be reached | Not asked by itself; Add says the maps are still in this browser and changes nothing |
| 14 | Keep, then sign out | The maps are back |
| 15 | Only a blank map here | No popup; nothing uploaded |
| 16 | Account with no maps; Add | The newest added map opens; the account's blank map goes |
| 17 | By hand: signed out, write a map, sign in with Google, Add | No toast; the map shows on another device (offline, a toast says it will upload when you're back online) |
| 18 | By hand: look at the popup wide and at phone width | Fits the screen; long names wrap; focus is on Add; Tab stays inside |

## Running the script
1. Serve the repo: `python3 -m http.server 8000`, then open `http://localhost:8000/mindsea/`.
2. Sign out if needed. Open DevTools → Console, paste the contents of `sign-in-guest.test.js`, press Enter.
3. It prints PASS / FAIL for each case, then a summary. Results are also kept in `window.signInGuestResults`.
