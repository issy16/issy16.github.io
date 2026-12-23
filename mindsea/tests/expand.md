# Expand (first AI tool use)

**Rule:** Select an idea and press **E** (or the dock's **✦ AI Expand** button). Claude reads the whole map and adds up to 6 child ideas under it (usually 3–6; none, with a one-sentence reason in the toast, if nothing useful fits). Hovering or keyboard-focusing the button shows a tooltip card at once: a pink **AI Expand** strip with a small **E** key at its right (the shortcut lives here; the button has no E badge), a small picture of the idea growing three ghost branches (plays once per hover; still under reduced motion), and "See where this idea could go. AI reads your map and adds new branches here." (no native `title`, whose delay the browser sets; no tooltip on touch, where the label says it). Only the owner (`data-ai="on"`, see [owner-only.md](owner-only.md)) and visitors with a try-out link ([tryout.md](tryout.md)) see the button; for anyone else E does nothing.

For the owner it is a manual tool-use loop run by the page (a try-out makes one request instead, and its ideas go through the same `add_ideas` step): Claude calls `get_map` (the whole map as an outline, selected node marked `◀ SELECTED`) and `add_ideas` (adds children under the selected node only; any idea whose text already exists anywhere in the map is skipped, ignoring case, spacing and a trailing ? or .). The page runs each tool on the map and sends back `tool_result`, at most 4 turns. Bad tool input gets `is_error: true` back instead of a crash. When ideas are added, Expand arranges around the idea right away, in the same step: each new idea glides once (about a second) from its parent to its final spot, and the view pans (zooming out only if needed) so the idea and all its new ideas are on screen. Motion runs at the same speed on 60 and 120 Hz screens. Expand arranges around the idea, the same as Tidy → **Arrange** with it selected (its level; the whole map for the central idea). All ideas from one expand, and that layout, are undone with one Ctrl/⌘ Z. Colors follow **+ Child**: under the central idea each new branch gets its own side and the least-used palette color (its connector matches); under any other idea the new children take that branch's color. The model (Claude Haiku 5.5) is fixed in the `ai` Edge Function.

Run [expand.test.js](expand.test.js) in the console on http://localhost:8000/mindsea/. Cases 3–5 call Claude (costs a little credit), so they run only after `window.expandLive = true`; otherwise they SKIP. They expand the selected idea (or the central one) and undo it at the end.

| # | Do | Expected |
|---|---|---|
| 1 | Signed out or non-owner, select an idea | No Expand button; E adds nothing |
| 2 | Owner, select an idea | Expand button shown |
| 3 | Expand an idea | 0–6 new children under it, none matching any idea in the map; with 0 the toast shows Claude's reason |
| 4 | Ctrl/⌘ Z once | All the new ideas are gone |
| 5 | Any expand | At most 4 turns |
| 6 | Tool gets a missing node, the wrong parent, an empty list or an unknown tool | `is_error: true` result, map unchanged |
| 6b | `get_map` | Whole outline, including other branches, with the selected node marked |
| 7 | `add_ideas` with the text of an idea from another branch (different case, extra ?) | Skipped: `is_error: true`, map unchanged. Needs a map with more than one idea; skipped otherwise |
| 8 | Expand the central idea | Each new branch a different palette color (least-used first), connector the same color; not all pink |
| 9 | Expand any other idea | New children have that branch's color |
| 10 | After an expand that added ideas, press Shift T with the idea still selected | Nothing moves: the area was already arranged |
| 11 | Look at the button, hover or Tab to it | Label ✦ AI EXPAND, no E badge (pixel sparkle in pink); strip reads AI EXPAND with an E key, no `title`; the tooltip card (strip, preview, two lines) appears right away above it, branches drawing in; the card stays inside the window, also on a 375px phone |
| 12 | Add ideas through the tool runner, watch | They start at the parent, are still moving after 250 ms (a glide, not a snap), end with no overlaps, fully between the top bar and the dock, and Shift T then moves nothing |
