# A new sibling never overlaps

**Rule:** Adding a sibling (Enter, or the dock's sibling button) puts the new idea right below the one you're on and makes room for it.
- **Auto on:** the map is arranged as usual, so the new idea slots into the list.
- **Auto off:** the siblings below it (with their branches) and the branches next to that level are pushed down, the same as when a new child is added. Everything above stays where you put it.

Run [sibling-place.test.js](sibling-place.test.js). It builds a map named `zz-sibling-place` (center → A (a1, a2, a3, a4), B (b1)) and deletes it at the end.

| # | Do | Expected |
|---|---|---|
| 1 | Auto off. Select a1, press Enter, type "new", Esc | "new" sits between a1 and a2; no two ideas overlap |
| 2 | Same, from a3 | "new2" between a3 and a4; no overlaps |
| 3 | Auto off: ideas above the new one | a1 hasn't moved |
| 4 | Auto on. Select a2, press Enter, type "new3", Esc | No overlaps |
