# Maps drawer hides on map interaction

**Rule:** while the Maps drawer is open, a click, tap, drag or scroll on the map closes it. Interacting inside the drawer keeps it open. Exception: on the tour's "Your maps" card the drawer stays open (see [tour-drawer.md](tour-drawer.md)).

**Animation:** the drawer fades in while sliding 14px from the left (200ms, ease-out) and fades out while drifting 14px left (160ms, ease-in). With reduce motion on, it appears and disappears at once. While closed it can't be clicked or focused.

Run [drawer-auto-hide.test.js](drawer-auto-hide.test.js) to check cases 1–6 and 8–10 automatically. Check 7 by hand.

| # | Case | Expected |
|---|---|---|
| 1 | Drawer open, click empty map | Drawer closes, Maps button not lit |
| 2 | Drawer open, scroll wheel on map | Drawer closes; the map still zooms |
| 3 | Drawer open, touch tap on map | Drawer closes |
| 4 | Drawer open, pointerdown on an idea | Drawer closes |
| 5 | Drawer open, click inside the drawer (list, Select) | Drawer stays open |
| 6 | Tour on "Your maps", click the map | Drawer stays open |
| 7 | Phone width, open drawer, drag or pinch the map | Drawer closes, pan/pinch still works |
| 8 | Drawer open, at rest | Opacity 1, no offset |
| 9 | Drawer closed, at rest | Opacity 0, 14px left, not visible, no pointer events |
| 10 | Right after closing | Still fading (opacity between 0 and 1), then fully hidden |

## Running the script
1. Serve the repo: `python3 -m http.server 8000`, then open `http://localhost:8000/mindsea/`.
2. Open DevTools → Console, paste `drawer-auto-hide.test.js`, press Enter.
3. It prints PASS / FAIL per case and sets `window.drawerAutoHideResults`. It leaves the drawer closed and no tour running.
