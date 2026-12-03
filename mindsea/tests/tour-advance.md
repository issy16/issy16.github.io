# Tour cards: when a card moves on

**Rule:** a card never moves on by itself. Only Next and Back change the card. Doing a card's action (rename, branch, sibling, drag or zoom, opening Maps) leaves the card where it is. It only marks the action as done, so Next won't do it again for the user.

Run [tour-advance.test.js](tour-advance.test.js) to check every case below. It creates a new, empty map so the Next-fills-the-map cases can run, and leaves that map behind.

| # | Card | Do | Expected |
|---|---|---|---|
| 1 | 2 Name an idea | Rename the central idea | Card stays on 2 |
| 2 | 2 Name an idea | Next after renaming | Card 3; the user's name is kept (not replaced with "Trip to Japan") |
| 3 | 3 Add a branch | + Branch (or Tab) | Card stays on 3 |
| 4 | 3 Add a branch | Next after adding a branch | Card 4; no extra branch added |
| 5 | 4 Add a sibling | + Sibling (or Enter) | Card stays on 4 |
| 6 | 4 Add a sibling | Next after adding a sibling | Card 5; no extra sibling added |
| 7 | 5 Move around | Drag the sea | Card stays on 5 |
| 8 | 5 Move around | Scroll or pinch to zoom | Card stays on 5 |
| 9 | 5 Move around | Next | Card 6 |
| 10 | 6 Your maps | Close and reopen the drawer | Card stays on 6 |
| 11 | 2 Name an idea | Do another card's action (+ Branch) | Card stays on 2 |
| 12 | Any | Next without doing the action, on an empty map | Next does it for the user: "Trip to Japan", then "Food", then "Temples" |
| 13 | Any | Wait 2 s after any action | Card still unchanged |

## Running the script
The script turns AI off for its run (and puts it back), so it checks the 7-card tour even when you're signed in as the owner. The AI card is in [tour-ai.md](tour-ai.md).

1. Serve the repo: `python3 -m http.server 8000`, then open `http://localhost:8000/mindsea/`.
2. Open DevTools → Console, paste the contents of `tour-advance.test.js`, press Enter.
3. It prints PASS / FAIL for each case, then a summary. Results are also kept in `window.tourAdvanceResults`.
