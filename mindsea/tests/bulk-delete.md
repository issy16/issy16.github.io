# Bulk delete maps

**Rule:** In the Maps drawer, **Select** (top right, next to the map count) switches the list into select mode. Clicking a map then toggles it (□ / ■, `aria-pressed`) instead of opening it, and the × buttons are hidden. The bottom row becomes "N selected · All · Delete N · Done". **Delete N** asks "Delete N maps?" with **Delete** and **Cancel** (Cancel has focus). Delete removes every selected map (each gets a tombstone so sync deletes it on the server too), leaves select mode, and toasts "Deleted N maps". If the open map was deleted, the most recent remaining map opens; if none remain, a blank map is made. **Esc** leaves select mode before it closes the drawer. Reopening the drawer always starts outside select mode.

Run [bulk-delete.test.js](bulk-delete.test.js). It adds three throwaway maps named `zz-bulk-*` and deletes only those.

| # | Do | Expected |
|---|---|---|
| 1 | Open Maps, click Select | Pick bar shows "0 selected", Delete disabled; normal row, Select and × buttons hidden |
| 2 | Click two maps | Both marked picked with `aria-pressed="true"`; "2 selected"; "Delete 2"; no map opened |
| 3 | Click one again | Unpicked; "1 selected" |
| 4 | All, then None | All picks every map and becomes None; None clears |
| 5 | Pick the 3 test maps (one open), Delete 3 → Cancel | Confirm shows "Delete 3 maps?", Cancel focused; Cancel goes back, maps kept, still picked |
| 6 | Delete 3 → Delete | The 3 are gone, each in `store.tomb`; select mode off; toast "Deleted 3 maps"; another map is open |
| 7 | Select, then Esc | Leaves select mode; drawer still open. Esc again closes it |
| 8 | Close and reopen the drawer while selecting | Opens in normal mode |
| 9 | By hand, signed in | Deleted maps disappear on another device after sync |

## Running the script
1. Serve the repo: `python3 -m http.server 8000`, then open `http://localhost:8000/mindsea/`.
2. Open DevTools → Console, paste the contents of `bulk-delete.test.js`, press Enter.
3. It prints PASS / FAIL for each case and keeps results in `window.bulkDeleteResults`.
