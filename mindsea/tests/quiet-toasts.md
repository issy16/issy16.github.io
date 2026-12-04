# Quiet toasts and plain Tidy labels

**Rule:** No toast repeats what you can already see happen.
- **AI Expand:** no "Added n ideas" toast; the "Thinking…" toast goes away when the new ideas glide in. When nothing was added, the toast still gives Claude's reason.
- **Fold all / Unfold all:** no "Folded n branches" / "Unfolded n ideas" toast. "Nothing left to fold" and "Everything is already unfolded" still show, since nothing moves then.
- **Auto:** turning Auto on or off (button or A) shows no toast; the button's on/off look says it. Its tooltip is **Auto arrange**. Dragging an idea while Auto is on still turns it off with a toast, since that change isn't something you clicked.

The Tidy menu's Clean up and Arrange have no tooltips. Their second lines read **Keep your layout** and **Apply the default layout**.

Run [quiet-toasts.test.js](quiet-toasts.test.js). It builds a map named `zz-quiet-toasts` (center → A (A1 → a)) and deletes it at the end.

| # | Do | Expected |
|---|---|---|
| 1 | Look at the page source for the expand result | No "Added n ideas" toast; the reason toast for 0 ideas is still there |
| 2 | Select the center, Tidy → Fold all | A1 hidden; no toast |
| 3 | Tidy → Fold all again | Toast "Nothing left to fold" |
| 4 | Tidy → Unfold all | A1 shows; no toast |
| 5 | Press A twice | No toast either time; Auto back where it was |
| 6 | Look at the Auto button | Tooltip (`title`) "Auto arrange" |
| 7 | Open Tidy, look at Clean up and Arrange | No `title`; second lines "Keep your layout" and "Apply the default layout" |
| 8 | By hand (owner): expand an idea | "Thinking…" shows, then goes away as the ideas glide in; no "Added" toast |
