# Quiet toasts and plain Tidy labels

**Rule:** No toast repeats what you can already see happen. A toast shows only when something went wrong, when nothing happened, to explain how to use a mode you just started, or to say something you can't see (like ideas cut to 200 characters or maps waiting to upload).
- **No "done" toasts:** Undo, Redo, deleting ideas (one or several), attaching an idea by dragging, removing or cancelling a link, selecting by drag, turning on Select area, Tidy (Clean up, Arrange, Sort), removing a saved color, following the branch color, a new map, deleting maps, copying, saving or cancelling a save, opening an import, coming back to the app, signing in, maps added to your account, and changes pulled in from another device all happen with no toast.
- **Still shown:** an import says only how many long ideas were cut; maps added at sign-in while offline say they'll upload when you're back online; "Thinking…" while AI works and "Signing out…" when sign-out is slow, since otherwise nothing shows it's working.
- **AI Expand:** no "Added n ideas" toast; the "Thinking…" toast goes away when the new ideas glide in. When nothing was added, the toast still gives the reason: the map is full (see [map-limits.md](map-limits.md)), or else Claude's own words.
- **Fold all / Unfold all:** no "Folded n branches" / "Unfolded n ideas" toast. "Nothing left to fold" still shows, since nothing moves then.
- **Auto:** turning Auto on or off (button or A) shows no toast; the button's on/off look says it. Its name is **Auto arrange**, and its hover title (after about 1 s, see [toolbar-titles.md](toolbar-titles.md)) shows just the key, **A**. Dragging an idea while Auto is on still turns it off with a toast, since that change isn't something you clicked.

The Tidy menu's Clean up and Arrange have no tooltips. Their second lines read **Keep your layout** and **Apply the default layout**.

Run [quiet-toasts.test.js](quiet-toasts.test.js). It builds a map named `zz-quiet-toasts` (center → A (A1 → a)) and deletes it at the end.

| # | Do | Expected |
|---|---|---|
| 1 | Look at the page source for the expand result | No "Added n ideas" toast; the reason toast for 0 ideas is still there |
| 2 | Select the center, Tidy → Fold all | A1 hidden; no toast |
| 3 | Tidy → Unfold all (the same item, now reading Unfold all) | A1 shows; no toast |
| 4 | Select a (no branches), Tidy → Fold all | Toast "Nothing left to fold" |
| 5 | Press A twice | No toast either time; Auto back where it was |
| 6 | Look at the Auto button | Named "Auto arrange"; hover title "A" |
| 7 | Open Tidy, look at Clean up and Arrange | No `title`; second lines "Keep your layout" and "Apply the default layout" |
| 8 | By hand (owner): expand an idea | "Thinking…" shows, then goes away as the ideas glide in; no "Added" toast |
| 9 | Select a, press Delete | a is gone; no toast |
| 10 | ⌘Z, then ⌘⇧Z | a comes back, then goes again; no toast either time |
| 11 | Select the center, Tidy → Clean up, then Sort | No toast |
| 12 | Select A, press Link, then Esc | The "tap the idea" hint shows; Esc ends linking with no toast |
| 13 | Look at the page source | None of the removed "done" toasts are left (including "Undo brings them back" and the Select area tip); the cut note is still there |
| 14 | Delete the test map from Maps | No toast |
