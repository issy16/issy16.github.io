# Expand (first AI tool use)

**Rule:** Select an idea and press **E** (or the dock's **Expand** button). Claude adds 3–6 short child ideas under it. Only the owner sees the button (`data-ai="on"`, see [owner-only.md](owner-only.md)); for anyone else E does nothing.

It is a manual tool-use loop run by the page: Claude calls `get_context` (reads the idea's path, siblings and children) and `add_ideas` (adds children under the idea being expanded only). The page runs each tool on the map and sends back `tool_result`, at most 4 turns. Bad tool input gets `is_error: true` back instead of a crash. All ideas from one expand are undone with one Ctrl/⌘ Z. The model (Claude Haiku 5.5) is fixed in the `ai` Edge Function.

Run [expand.test.js](expand.test.js) in the console on http://localhost:8000/mindsea/. Cases 3–5 call Claude (costs a little credit), so they run only after `window.expandLive = true`; otherwise they SKIP. They expand the selected idea (or the central one) and undo it at the end.

| # | Do | Expected |
|---|---|---|
| 1 | Signed out or non-owner, select an idea | No Expand button; E adds nothing |
| 2 | Owner, select an idea | Expand button shown |
| 3 | Expand an idea | 3–6 new children under it, none repeating existing children |
| 4 | Ctrl/⌘ Z once | All the new ideas are gone |
| 5 | Any expand | At most 4 turns |
| 6 | Tool gets a bad id, the wrong parent, an empty list or only duplicates | `is_error: true` result, map unchanged |
