# Sea drift

**Rule:** Sea dust rises at a steady speed that grows with depth (1× at the surface, 2.5× at the bottom). Changing depth, for example by selecting a deeper idea, changes only how fast the dust rises from then on. Dust that has already drifted never jumps or sweeps, however long the page has been open.

Run [sea-drift.test.js](sea-drift.test.js) to check every case below. It only reads the page source.

| # | Situation | Do | Expected |
|---|---|---|---|
| 1 | Any | Look at how a dust particle's height is worked out | From the drift built up so far (`seaDrift * p.v`), not total time × depth speed |
| 2 | Any | Look at how the drift builds up each frame | `seaDrift += dt * (1 + k * 1.5)` |
| 3 | Tab hidden, then shown again | Next frame | One frame adds at most 0.1 s of drift |
| 4 | Reduced motion on | Any frame | Drift does not grow |
| 5 | Page open 5 minutes | Select an idea two levels down | Dust keeps rising smoothly, no sweep (check by eye) |
