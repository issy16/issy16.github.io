# Tidy follows the selection

**Rule:** Every Tidy action works on what is selected.
- **Whole map:** when nothing is selected, the central idea is selected, or several ideas are selected.
- **That idea's branch:** when any other idea is selected.
  - Clean up, Arrange and Sort tidy that idea's level.
  - **Fold all / Unfold all** is one menu item. It reads **Unfold all** while anything in the scope is folded, and then opens every folded idea there; otherwise it reads **Fold all** and folds the children, so only the next level shows.

The Tidy menu header is just **Tidy**, with no "Whole map" or "Around …" label.

After tidying an area, the branches next to it (at every level up to the center) are pushed apart so the area never overlaps them. They move as whole branches and keep their order.

**U** does both jobs: if anything in the scope is folded it unfolds, otherwise it folds. There is no Shift U, and the menu item shows **U**.

Undo and Redo in the bottom bar are arrow icons (↶ ↷) named "Undo" / "Redo", with the shortcut in the tooltip.

Run [tidy-scope.test.js](tidy-scope.test.js) for cases 1–7 and 9. It builds a map named `zz-tidy-scope` (center → A (A1 → a, A2 → b), B (B1 → c)) and deletes it at the end.

| # | Do | Expected |
|---|---|---|
| 1 | Open Tidy with nothing selected, then with A selected | Header reads just "Tidy" both times |
| 2 | Select the center → Tidy → Fold all | A and B stay; A1, A2, B1 hidden |
| 3 | Center still selected, press Shift+F | Everything shows again |
| 4 | Select A, press Shift+F | a and b hidden; A1, A2 and c still show |
| 5 | A still selected, press Shift+F | a and b show again |
| 6 | A selected, nothing folded: open Tidy. Press Shift+F, open Tidy again. Press Shift+F | One fold item, showing Shift F: "Fold all" first, then "Unfold all"; the list's Shift + F row says "Fold or unfold all: the selected branch, or the whole map"; no U row |
| 7 | Look at Undo / Redo, click Undo, then Redo | Each is an icon (no text) named Undo / Redo; Undo folds A's branch back, Redo opens it again |
| 8 | By hand: select A1, Tidy → Clean up / Arrange / Sort | Only A's level moves; no toast |
| 9 | Auto off. Give B1 seven more children, select c, press Shift T (Arrange) | B1's level is arranged and the branches next to it move aside: no two ideas overlap |
