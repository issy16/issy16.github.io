# Idea length limit

**Rule:** An idea holds up to 200 visible characters.
- **Editor:** a counter (`185 / 200`) appears once the text reaches 180 characters and turns pink past 200. Changed text over 200 isn't saved: Enter, Esc, Tab, clicking elsewhere and other actions leave the text in the editor and ask for a shorter one. Unchanged text is never blocked.
- **Canvas:** text wraps inside the idea's width, long strings with no spaces included. Up to four lines show; the full text shows while editing.
- **Maps drawer:** each title is one line with an ellipsis. The list never scrolls sideways.
- **Imported files** (outline, JSON backup, file upload): each idea over 200 characters is cut to 200, and the import message says how many were cut.
- **Maps already saved** (in this browser or synced): long text is kept as is and shown with the rules above. Unchanged text is never blocked when edited.
- **AI apps (MCP):** a title, name or outline line over 200 characters is refused. Nothing is saved, and the answer lists each line to shorten (`cd mindsea-mcp && npm test`).
- **AI Expand:** generated ideas over 200 characters are not added (the tool result tells Claude), and the prompt asks for short labels or brief questions under 200 characters.

Run [idea-limit.test.js](idea-limit.test.js) to check every case below. It creates new maps and leaves them behind.

| # | Situation | Do | Expected |
|---|---|---|---|
| 1 | Editing a new idea | Type 170 characters | No counter |
| 2 | Editing | Type 185 characters | Counter `185 / 200`, not pink |
| 3 | Editing | Paste 210 characters, press Enter | Still editing, text kept, counter `210 / 200` in pink, toast asks to shorten to 200 |
| 4 | After case 3 | Click empty sea | Still editing, text kept |
| 5 | After case 3 | Shorten to 200, press Esc | Saved with all 200 characters |
| 6 | An idea of 200 characters, no spaces | Look | Wraps inside the idea (no overflow), at most four lines tall |
| 7 | An idea of 200 characters with words | Edit it | Taller than four lines while editing; back to four lines after |
| 8 | Import an outline whose central idea has 300 characters | Open it | Cut to the first 200 characters; toast says 1 long idea was cut |
| 9 | Import a JSON backup whose idea has 250 characters | Open it | Cut to the first 200 characters; toast says so |
| 10 | After case 8 | Open the maps drawer | Long title on one line with an ellipsis; the list doesn't scroll sideways |
| 11 | AI Expand | Read the prompt and tool | Not run here (needs AI). The code rejects ideas over 200 with `tooLong` in the tool result |
