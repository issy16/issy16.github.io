# Dive

**Rule:** Dive (D) focuses one idea. Its own branch (the idea, everything under it, and the path up to the central idea) stays at full strength. Every other branch fades but stays readable. A single click on empty sea lights every idea again, as if diving on the central idea, and stays in Dive; the camera doesn't move. Clicking an idea then focuses it again. Esc or Surface ends Dive. Dragging the sea pans and stays in Dive.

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
