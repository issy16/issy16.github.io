# Tour: the AI Expand card

**Rule:** the tour has an "Expand with AI" card, right after "Add a sibling", only for people who can use AI (the page's `data-ai` is `on`; the owner, or a visitor with a try-out link). Everyone else sees the same 7 cards as before. The list of cards is picked when the tour starts and never changes mid-tour. The card points at the AI Expand button, and Next never calls AI for the user.

Run [tour-ai.test.js](tour-ai.test.js) to check every case below. It creates a new, empty map (left behind afterwards) and sets `data-ai` by hand, then puts it back. It never presses AI Expand, so it needs no account.

| # | AI | Do | Expected |
|---|---|---|---|
| 1 | off | Start the tour, Next past "Add a sibling" | No "Expand with AI" card; next card is "Move around"; 7 dots |
| 2 | on | Start the tour, Next past "Add a sibling" | Card is "Expand with AI"; 8 dots, 5th is on |
| 3 | on | On that card | Demo shows Kyoto, Ramen, Onsen and the E key; text names E and AI Expand |
| 4 | on | Select an idea on that card | Dashed ring sits on the AI Expand button |
| 5 | on | Next on that card, on an empty map | Card is "Move around"; no ideas added |
| 6 | on → off | Turn AI off mid-tour, Back | Still "Expand with AI" (list fixed for this run) |
| 7 | on | Back from "Move around" twice | "Expand with AI", then "Add a sibling" |

## Running the script
1. Serve the repo: `python3 -m http.server 8000`, then open `http://localhost:8000/mindsea/`.
2. Open DevTools → Console, paste the contents of `tour-ai.test.js`, press Enter.
3. It prints PASS / FAIL for each case, then a summary. Results are also kept in `window.tourAiResults`.
