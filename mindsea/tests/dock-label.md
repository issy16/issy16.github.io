# Dock label (Idea / Central idea)

**Rule:** The dock's pink header word names what is selected: **Central idea** when the central idea alone is selected, **Idea** otherwise (any other idea, nothing selected, several ideas, or a link). Shown uppercase like every panel label.

Run [dock-label.test.js](dock-label.test.js) in the console on http://localhost:8000/mindsea/.

| # | Do | Expected |
|---|---|---|
| 1 | Nothing selected (Esc) | Idea |
| 2 | Click the central idea | Central idea |
| 3 | Click any other idea | Idea |
| 4 | Shift-click a second idea with the central idea selected | Idea |
