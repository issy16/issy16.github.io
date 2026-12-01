# Enter and Esc while typing

**Rule:** Enter works like Tab. While typing, Tab saves and adds a branch; Enter saves and adds a sibling. Esc finishes typing and keeps the text. Shift+Enter adds a new line. An empty new idea is dropped when you leave it, so Enter on an empty idea ends a list.

Run [enter-key.test.js](enter-key.test.js) to check every case below. It creates new, empty maps and leaves them behind.

| # | Situation | Do | Expected |
|---|---|---|---|
| 1 | Idea selected, not typing | Enter | New sibling below it, in edit mode |
| 2 | Typing in a branch idea ("Food") | Enter | "Food" saved; new sibling in edit mode |
| 3 | Typing new ideas, list-style | Food ⏎ Temples ⏎ | Both saved as siblings; a third in edit mode |
| 4 | Typing in a new, empty idea | Enter | Empty idea removed, nothing added, not typing |
| 5 | Renaming the central idea | Enter | Name saved; a new child in edit mode |
| 6 | Renaming an idea | Esc | Text saved, nothing added, not typing |
| 7 | Typing in a new idea with text | Esc | Idea kept with its text |
| 8 | Typing | Shift+Enter | Still typing, nothing added |
| 9 | Typing | Tab | Saved + new branch under it, in edit mode |
| 10 | Typing | Click the sea | Text saved, not typing |
| 11 | After case 2 | Undo | New sibling removed |
| 12 | Tour card 4 | Read the text | "Press Enter, or tap + Sibling." |
| 13 | Tour card 4, while typing | Enter once | One sibling added; card stays on 4 |

## Running the script
1. Serve the repo: `python3 -m http.server 8000`, then open `http://localhost:8000/mindsea/`.
2. Open DevTools → Console, paste the contents of `enter-key.test.js`, press Enter.
3. It prints PASS / FAIL for each case, then a summary. Results are also kept in `window.enterKeyResults`.
