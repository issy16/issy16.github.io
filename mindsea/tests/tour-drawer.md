# Tour cards and the Maps drawer

**Rule:** the Maps drawer is open on the "Your maps" card and closed on every other card. The tour closes it when the user leaves that card by Next, Back or Skip.

Run [tour-drawer.test.js](tour-drawer.test.js) to check cases 1–12 automatically. Check 13 and 14 by hand.

| # | Case | Expected |
|---|---|---|
| 1 | Tour starts (first visit) | Card 1, drawer closed, Start clickable |
| 2 | Replay from ? while the drawer is open | Card 1, drawer closes, Start clickable |
| 3 | Cards 1–5, shown by Next or Back | Drawer closed |
| 4 | User opens the drawer on cards 1–5 or 7 (Maps button / M) | Card hides while the drawer is open, comes back when it closes; the tour doesn't advance |
| 5 | Next from card 5 → "Your maps" | Drawer opens; card stays (no auto-advance) |
| 6 | Back from "You're set" → "Your maps" | Drawer opens |
| 7 | On "Your maps", the user closes the drawer, then reopens it | Card stays on "Your maps" both times |
| 8 | Next from "Your maps" → "You're set" | Drawer closes |
| 9 | Back from "Your maps" → "Move around" | Drawer closes |
| 10 | Skip on "Your maps" | Tour ends, drawer closes |
| 11 | Done on "You're set" | Tour ends, drawer stays closed |
| 12 | Skip on cards 1–5 | Tour ends, drawer stays closed |
| 13 | Every card, real mouse clicks | Next / Back / Skip work; clicking Next repeatedly at the same spot walks all 7 cards |
| 14 | 375px phone width, cards 5–7 | Same results as cases 5, 8 and 9 |

## Running the script
The script turns AI off for its run (and puts it back), so it checks the 7-card tour even when you're signed in as the owner. The AI card is in [tour-ai.md](tour-ai.md).

1. Serve the repo: `python3 -m http.server 8000`, then open `http://localhost:8000/mindsea/`.
2. Open DevTools → Console, paste the contents of `tour-drawer.test.js`, press Enter.
3. It prints PASS / FAIL for each case, then a summary. It leaves the tour closed and the drawer closed.
