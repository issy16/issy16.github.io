# Plainer toolbars, shortcuts in hover titles

**Rule:** The bottom toolbar (dock) reads **+ Child** (was + Branch) with its **Tab** badge; **+ Sibling Enter** and **+ Parent Shift Tab** keep their badges. There is no **Edit** button: double-click, Space or F2 still edit. **Link**, **Fold/Unfold**, **More** and **Delete** show no key badge; the key is in a hover title instead: "Link (L)", "Fold (F)" / "Unfold (F)", "More colors (C)", "Delete (Del)". **AI Expand** shows no E badge; its existing card (which opens at once) reads **AI Expand (E)**. Undo and Redo use the same hover title. The top bar drops the small key badges beside **Maps**, **Search**, **Auto** and **Dive mode**; their hover titles read "Maps (M)", "Search (/)", "Auto arrange (A)", "Dive mode (D)". **Sign in** and **?** have hover titles too ("Sync your maps across devices", "Keyboard shortcuts (?)").

Hover titles are one shared tip, in the map-title tip's look. It shows when the pointer rests on the button about 1 s (or keyboard focus stays there), below top-bar buttons and above dock buttons, kept on screen. It goes away when the pointer leaves, on a click, key press, wheel or scroll. No tip on touch. No native `title` on these buttons (its delay is the browser's). Buttons keep their names for screen readers (Auto is named "Auto arrange") and announce their key with `aria-keyshortcuts`.

**F** folds or unfolds the selected idea. **Shift + F** folds or unfolds all (was U): the selected branch, or the whole map. U does nothing. The shortcut list and Tidy menu show Shift F.

Run [toolbar-titles.test.js](toolbar-titles.test.js) on http://localhost:8000/mindsea/, signed out. It builds a map named `zz-toolbar-titles` (center → A (A1)) and deletes it at the end.

| # | Do | Expected |
|---|---|---|
| 1 | Select A, look at the dock | "+ Child Tab", "+ Sibling Enter", "+ Parent Shift Tab"; no Edit button; Link, Fold, More, Delete, AI Expand have no badge |
| 2 | Look at the top bar | Maps, Search, Auto, Dive mode have no badge; Auto is named "Auto arrange" |
| 3 | Look at every dock and top-bar button | No native `title` (color swatches keep their color name); Link/Fold/More/Delete/Undo/Redo and Maps/Search/Auto/Dive/Sign in/? have the hover titles above; each with a key has `aria-keyshortcuts` |
| 4 | Rest the pointer on Link | No tip at 0.5 s; at about 1 s the tip reads "Link (L)", above the button, on screen |
| 5 | Move to Delete, wait 1 s; then leave | Tip reads "Delete (Del)"; gone after leaving |
| 6 | Rest on Maps 1 s, then click | Tip "Maps (M)" below the button; the click hides it |
| 7 | Touch "hover" on Link | No tip |
| 8 | Press F, then look at Fold | A1 hidden; button reads "Unfold", hover title "Unfold (F)" |
| 9 | Select the center, press Shift+F, then Shift+F again | Folds all (A1 hidden), then unfolds all (A1 shows) |
| 10 | Press U | Nothing folds |
| 11 | Open the shortcut list and Tidy | List has "Shift + F" (fold all) and no U row; Tidy's fold item shows "Shift F" |
| 12 | Select A, press Space | A is being edited (Edit button gone, key still works) |
| 13 | By hand: Tab to Link and wait | Tip shows after about 1 s |
| 14 | By hand: 375px phone | Dock and top bar fit, no badges except on the + buttons; no tips on tap |
