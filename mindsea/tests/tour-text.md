# Tour card text

**Rule:** The tour cards' text names keys and buttons with key chips only, with no black arrow-cursor icon in the sentence ("Press Tab, or tap + Branch."). The animated demo above the text keeps its cursors. The last card reads just "All controls are under ?." (no "Saves automatically."). The first how-to card names both ways to rename: "Double-click or press Space to rename it." (Space starts typing on the selected idea, as F2 does). Its demo shows a **Space** key chip, like the Tab and Enter chips on the next cards. The card's Back button is an arrow **←** (named "Back" for screen readers).

Run [tour-text.test.js](tour-text.test.js). It plays the tour with the AI card in (forcing `data-ai="on"` for the card list only, then restoring it) and skips out at the end.

| # | Do | Expected |
|---|---|---|
| 1 | Next through every card | No card's text has an arrow icon; the only icon left in any text is AI Expand's sparkle |
| 2 | Read Add a branch, Add a sibling, Your maps | "Press Tab, or tap + Branch." / "Press Enter, or tap + Sibling." / "All your maps are here, under Maps." |
| 3 | Read You’re set | "All controls are under ?." |
| 4 | Read Name an idea | "Double-click or press Space to rename it.", Space as a key chip |
| 5 | Look at Name an idea's demo | A Space key chip in the corner, pressed as the cursor double-clicks |
| 6 | Look at Back on any card after the first | Shows ←; screen readers say "Back" |
