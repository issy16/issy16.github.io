# Dive

**Rule:** Dive (D) focuses one idea. Its own branch (the idea, everything under it, and the path up to the central idea) stays at full strength. Every other branch fades but stays readable. A single click on empty sea lights every idea again, as if diving on the central idea, and stays in Dive; the camera doesn't move. Clicking an idea then focuses it again. Esc or Surface ends Dive. Dragging the sea pans and stays in Dive. Editing still works in Dive: Tab adds a child under the focus (already lit); Enter adds a sibling and lights it along with everything already lit; a new free idea (double-click the sea, or N) takes the focus, the camera centers on it, and the rest fades. A faded link's arrowheads fade with it. An idea linked to an idea in the focused branch (or a sibling added with Enter) lights too, with its link: one hop, not that idea's children, and links from the path above the focus don't count.

Run [dive.test.js](dive.test.js) to check every case below. It creates a new map and leaves it behind.

| # | Situation | Do | Expected |
|---|---|---|---|
| 1 | Map: central idea → Food, Temples. Food selected | D | Diving; HUD says Food |
| 2 | Diving on Food | Look at Temples | Faded: opacity .22, blur .5px |
| 3 | Diving on Food | Look at Food and the central idea | Not faded |
| 4 | Diving on Food | Look at Temples' line | stroke-opacity .16 |
| 5 | Diving | Look at the CSS for faded links and link labels | .2 |
| 6 | Diving | Drag the sea | Still diving |
| 7 | Diving on Food | Click empty sea | Still diving; HUD names the central idea; nothing faded |
| 10 | After case 7 | Click Food | Diving on Food again; Temples faded |
| 8 | Diving | Esc | Dive ends |
| 9 | Diving | Surface button | Dive ends |
| 11 | Diving on Food | Tab, type Noodles | HUD says Food; Noodles lit; Temples faded |
| 12 | Diving on Food | Enter, type Markets | HUD says Food; Food, Noodles, Markets lit; Temples faded |
| 13 | Diving | Double-click empty sea, type Idea, finish | Idea lit while typing; HUD then says Idea; Food and Temples faded |
| 14 | Temples → Shrine; link Noodles ↔ Temples; dive on Food | Look | Temples and the link lit; Shrine faded |
| 15 | Same map, dive on Shrine | Look | Food and Noodles faded |
| 16 | Diving on Shrine (link Noodles ↔ Temples faded) | Look at the arrowheads | Faded too: fill-opacity .2 |
| 17 | Diving | N, type | New idea takes the focus; camera centers on it |
