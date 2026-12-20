# Fold the whole selection, and a plainer top and bottom bar

**Rule:** With several ideas selected, **F** and the dock's **Fold** button act on every selected idea that has branches. If all of them are folded, they all unfold and the button reads **Unfold**. Otherwise they all fold and it reads **Fold**. Ideas hidden by the fold leave the selection. With one idea selected, F works as before.

The bars carry no shortcut keys that people rarely use:
- **Select area** shows no `S`, and S no longer turns it on. Shift + drag the sea still selects by box.
- **Fit** shows no `0` badge; 0 still fits, and resting on Fit shows a small **0** hover title (see [toolbar-titles.md](toolbar-titles.md)).
- The shortcut list drops S and keeps 0 ("0 · A · M").

Turning on Select area and deleting several ideas show no toast.

Run [fold-select.test.js](fold-select.test.js). It builds a map named `zz-fold-select` (center → A (A1), B (B1), C) and deletes it at the end.

| # | Do | Expected |
|---|---|---|
| 1 | Select A, Shift-click B | Fold button enabled and reads "Fold" |
| 2 | Press F | A1 and B1 hidden; button reads "Unfold"; no toast |
| 3 | Click the button | A1 and B1 show again; button reads "Fold" |
| 4 | Select A, press F. Then select A and Shift-click B, press F | A was folded and B was not, so both end folded |
| 5 | Look at Select area, Fit and the shortcut list | No `S` on Select area, no `0` badge on Fit but a "0" hover title; the list has no "· S" and has "0 ·" |
| 5b | Pan away, press 0 | The map fits the screen again |
| 6 | Select nothing, press S | Select area stays off |
| 7 | Click Select area | It turns on with no toast; click again turns it off |
| 8 | Select A and Shift-click B, press Delete | Both gone; no toast |
