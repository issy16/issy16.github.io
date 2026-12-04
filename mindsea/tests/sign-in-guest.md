# Sign in: maps made while signed out are deleted

**Rule:** Signing in never puts this browser's signed-out (guest) maps into the account. When an account signs in on a browser that was signed out, the guest maps (`mindsea:v1`) are deleted from the browser, whatever is in them: nothing from them is uploaded or marked to upload. The account shows only its own maps (its kept copy `mindsea:v1:u:<uid>`, then the server's); an account with no maps gets one blank sample, which never uploads until someone writes in it. Signing in shows "Signed in as …" only: no "Moved N maps" toast. Signing out afterwards drops back to an empty guest (one blank map): the deleted guest maps don't come back. Reloading while signed in, or opening a map, never touches guest storage.

Run [sign-in-guest.test.js](sign-in-guest.test.js) **signed out** on http://localhost:8000/mindsea/. It uses a fake server in memory, never touches Supabase, and restores browser storage and reloads when done. Check 7 by hand.

| # | Do | Expected |
|---|---|---|
| 1 | Signed out with a written map, a blank and a tour map (Trip to Japan); sign in | None of them is in the account's maps; none is marked to upload |
| 2 | After 1 | `mindsea:v1` is gone from browser storage |
| 3 | After 1, the account already had maps | Its maps are all there; the open map is one of them |
| 4 | After 1, pull and push with the server | No guest map is uploaded; the server's maps arrive |
| 5 | Account with no maps; sign in from guest | One blank sample map, not uploaded |
| 6 | Signed in, then signed out | Guest has one blank map; none of the old guest maps |
| 6b | Switch to the account already active, without signing in fresh | `mindsea:v1` is left alone |
| 7 | By hand: signed out, write a map, sign in with the email link | Toast "Signed in as …" (no "Moved N maps…"); the map isn't in the drawer; sign out → it isn't back |

## Running the script
1. Serve the repo: `python3 -m http.server 8000`, then open `http://localhost:8000/mindsea/`.
2. Sign out if needed. Open DevTools → Console, paste the contents of `sign-in-guest.test.js`, press Enter.
3. It prints PASS / FAIL for each case, then a summary. Results are also kept in `window.signInGuestResults`.
