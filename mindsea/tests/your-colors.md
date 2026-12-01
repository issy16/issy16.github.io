# Your colors: saving and removing

**Rule:** a color picked with Custom… is saved first under YOUR COLORS (no duplicates, sea colors not saved, newest 12 kept). Each saved color has a × that removes it from the list only. Ideas already painted with it keep their color. The × shows on hover or keyboard focus, and is always shown on touch screens.

Run [your-colors.test.js](your-colors.test.js) to check cases 1–10. Check 11 and 12 by hand. The script creates a new, empty map and leaves it behind. Your saved colors are put back at the end.

| # | Do | Expected |
|---|---|---|
| 1 | Pick a custom color with Custom… | It's first under YOUR COLORS; the heading shows |
| 2 | Pick the same custom color again | No duplicate; it moves to first |
| 3 | Pick a sea color through Custom… | Not added to YOUR COLORS |
| 4 | Pick 13 custom colors | List keeps the newest 12 |
| 5 | Each saved swatch | Has a × labelled "Remove #rrggbb from your colors", hidden until hover or focus |
| 6 | Click a saved swatch | The selected idea takes that color |
| 7 | Click × on a saved color | Removed from the list; menu stays open; toast "Removed from your colors" |
| 8 | After case 7 | The idea painted with that color keeps it |
| 9 | Remove the last saved color | YOUR COLORS heading and grid hidden |
| 10 | Remove a color | Browser storage no longer has it (still gone after reload) |
| 11 | Phone width (touch, no hover) | × always visible; tapping it removes the color |
| 12 | Real size and 2× zoom | × sits on the swatch's top-right corner and doesn't shift the grid |

## Running the script
1. Serve the repo: `python3 -m http.server 8000`, then open `http://localhost:8000/mindsea/`.
2. Open DevTools → Console, paste the contents of `your-colors.test.js`, press Enter.
3. It prints PASS / FAIL for each case, then a summary. Results are also kept in `window.yourColorsResults`.
