# Delete one map

**Rule:** In the Maps drawer each map has a **×**. Clicking it turns the × into a single **Delete** button (focused); there is no Keep. Delete removes that map. Pressing anywhere else (another map, the list, the map behind) or **Esc** backs out and the × comes back; Esc does not close the drawer while Delete is showing.

Run [single-delete.test.js](single-delete.test.js). It adds a throwaway map named `zz-single` and deletes only that.

| # | Do | Expected |
|---|---|---|
| 1 | Click × on `zz-single` | Its row shows one Delete button, focused; no Keep; × gone from that row |
| 2 | Esc | × back, drawer still open |
| 3 | × then press on the drawer title | × back |
| 4 | × then Delete | `zz-single` gone and in `store.tomb` |

## Running the script
1. Serve the repo: `python3 -m http.server 8000`, then open `http://localhost:8000/mindsea/`.
2. Open DevTools → Console, paste the contents of `single-delete.test.js`, press Enter.
3. It prints PASS / FAIL for each case and keeps results in `window.singleDeleteResults`.
