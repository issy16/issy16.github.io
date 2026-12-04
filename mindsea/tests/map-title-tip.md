# Full map title on hover

**Rule:** In the maps drawer, a map title cut off with "…" shows in full as soon as you hover it (mouse or pen) or reach it with the keyboard. The tip sits just below the row (above it near the bottom of the screen), stays on screen, and goes away when the pointer leaves, focus moves, the list scrolls, you click, or the drawer closes. A title that fits shows no tip. No native `title`, whose delay the browser sets.

Run [map-title-tip.test.js](map-title-tip.test.js). It makes maps named `zz-tip-short` and a long `zz-tip-…` name and deletes them at the end.

| # | Do | Expected |
|---|---|---|
| 1 | Hover the long title | Tip shows right away with the whole title, fully on screen, no `title` attribute |
| 2 | Move the pointer off | Tip hidden |
| 3 | Hover the short title | No tip |
| 4 | Hover the long title, close the drawer | Tip hidden |
| 5 | By hand: Tab to the long title | Tip shows; Tab on hides it |
| 6 | By hand: tap a long title on a phone | No tip (the map just opens) |
