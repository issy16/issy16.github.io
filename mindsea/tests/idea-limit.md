# Idea length limit

**Rule:** An idea holds up to 120 visible characters.
- **Editor:** a counter (`105 / 120`) appears once the text reaches 100 characters and turns pink past 120. Changed text over 120 isn't saved: Enter, Esc, Tab, clicking elsewhere and other actions leave the text in the editor and ask for a shorter one. Unchanged text is never blocked.
- **Canvas:** text wraps inside the idea's width, long strings with no spaces included. Up to four lines show; the full text shows while editing.
- **Maps drawer:** each title is one line with an ellipsis. The list never scrolls sideways.
- **Existing and imported maps:** long text is kept as is and shown with the rules above.
- **AI Expand:** generated ideas over 120 characters are not added (the tool result tells Claude), and the prompt asks for short labels or brief questions under 120 characters.

Run [idea-limit.test.js](idea-limit.test.js) to check every case below. It creates new maps and leaves them behind.

| # | Situation | Do | Expected |
|---|---|---|---|
| 1 | Editing a new idea | Type 90 characters | No counter |
| 2 | Editing | Type 105 characters | Counter `105 / 120`, not pink |
| 3 | Editing | Paste 130 characters, press Enter | Still editing, text kept, counter `130 / 120` in pink, toast asks to shorten to 120 |
| 4 | After case 3 | Click empty sea | Still editing, text kept |
| 5 | After case 3 | Shorten to 120, press Esc | Saved with all 120 characters |
| 6 | An idea of 120 characters, no spaces | Look | Wraps inside the idea (no overflow), at most four lines tall |
| 7 | An idea of 120 characters with words | Edit it | Taller than four lines while editing; back to four lines after |
| 8 | Imported outline whose central idea has 200 characters | Open it | Text kept in full (200 characters) |
| 9 | After case 8 | Edit the central idea, change nothing, Esc | Saves (unchanged text isn't blocked) |
| 10 | After case 8 | Open the maps drawer | Long title on one line with an ellipsis; the list doesn't scroll sideways |
| 11 | AI Expand | Read the prompt and tool | Not run here (needs AI). The code rejects ideas over 120 with `tooLong` in the tool result |
