# Tidy follows the selection

**Rule:** Every Tidy action works on what is selected.
- **Whole map:** when nothing is selected, the central idea is selected, or several ideas are selected.
- **That idea's branch:** when any other idea is selected.
  - Clean up, Arrange and Sort tidy that idea's level.
  - Unfold all opens every folded idea inside the branch.
  - Fold all folds the branch's children, so only the next level shows.

The Tidy menu header is just **Tidy**, with no "Whole map" or "Around …" label.

After tidying an area, the branches next to it (at every level up to the center) are pushed apart so the area never overlaps them. They move as whole branches and keep their order.

**U** does both jobs: if anything in the scope is folded it unfolds, otherwise it folds. There is no Shift U, and both menu items show **U**.

Undo and Redo in the bottom bar are arrow icons (↶ ↷) named "Undo" / "Redo", with the shortcut in the tooltip.

Run [tidy-scope.test.js](tidy-scope.test.js) for cases 1–7 and 9. It builds a map named `zz-tidy-scope` (center → A (A1 → a, A2 → b), B (B1 → c)) and deletes it at the end.

| # | Do | Expected |
|---|---|---|
| 1 | Open Tidy with nothing selected, then with A selected | Header reads just "Tidy" both times |
| 2 | Select the center → Tidy → Fold all | A and B stay; A1, A2, B1 hidden |
| 3 | Center still selected, press U | Everything shows again |
| 4 | Select A, press U | a and b hidden; A1, A2 and c still show |
| 5 | A still selected, press U | a and b show again |
| 6 | Look at the menu and the shortcut list | Unfold all and Fold all both show U; the list's U row says "Fold or unfold all: the selected branch, or the whole map" |
| 7 | Look at Undo / Redo, click Undo, then Redo | Each is an icon (no text) named Undo / Redo; Undo folds A's branch back, Redo opens it again |
| 8 | By hand: select A1, Tidy → Clean up / Arrange / Sort | Only A's level moves; toast says "…around “A”" |
| 9 | Auto off. Give B1 seven more children, select c, press Shift T (Arrange) | B1's level is arranged and the branches next to it move aside: no two ideas overlap |
