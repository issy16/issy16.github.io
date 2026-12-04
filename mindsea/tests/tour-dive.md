# Tour cards and Dive mode

**Rule:** while Dive mode is on, the tour card and its ring hide and can't be clicked. When the user surfaces, the same card comes back and works. Diving never moves the tour forward or back. The card must really look hidden (opacity 0), not just be marked hidden: on card 1 the grow-in animation used to hold opacity 1, leaving an unclickable card on screen.

Run [tour-dive.test.js](tour-dive.test.js) to check cases 1–5 automatically. Check 6 by hand.

| # | Case | Expected |
|---|---|---|
| 1 | Tour on card 1, user clicks Dive | Card hidden (away), still card 1 |
| 2 | Surface (Surface button) | Card 1 back, clickable |
| 3 | Next after surfacing | Moves to card 2 |
| 4 | Dive on card 2, then Esc | Card hidden while diving, card 2 back after Esc |
| 5 | Dive with D key, surface with D | Same as cases 1–2 |
| 6 | Real mouse: Dive, Surface, then Next / Back / Skip | All work, card never stuck hidden or on top of dive mode |

## Running the script
1. Serve the repo: `python3 -m http.server 8000`, then open `http://localhost:8000/mindsea/`.
2. Open DevTools → Console, paste `tour-dive.test.js`, press Enter.
3. It prints PASS / FAIL per case and sets `window.tourDiveResults`. It leaves the tour closed and dive mode off.
