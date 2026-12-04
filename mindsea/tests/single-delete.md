# Delete one map

**Rule:** In the Maps drawer each map has a **×**. Clicking it opens a confirmation box: "Delete “name”?" with a note that this is final, can't be undone, and the map is gone from every device. **Cancel** is focused. **Delete** removes that map. **Cancel**, **Esc** or pressing outside the box backs out, the map stays and the drawer stays open.

Run [single-delete.test.js](single-delete.test.js). It adds a throwaway map named `zz-single` and deletes only that. Signed in or out, at `http://localhost:8000/mindsea/`. Checked by hand: the box's look on desktop and phone.

| # | Do | Expected |
|---|---|---|
| 1 | Click × on `zz-single` | Box opens naming `zz-single`, says it is final and can't be undone; Cancel focused; map still there |
| 2 | Esc | Box closes, map still there, drawer still open |
| 3 | × then Cancel | Box closes, map still there |
| 4 | × then press outside the box | Box closes, map still there |
| 5 | × then Delete | Box closes, `zz-single` gone and in `store.tomb` |

## Running the script
1. Serve the repo: `python3 -m http.server 8000`, then open `http://localhost:8000/mindsea/`.
2. Open DevTools → Console, paste the contents of `single-delete.test.js`, press Enter.
3. It prints PASS / FAIL for each case and keeps results in `window.singleDeleteResults`.
