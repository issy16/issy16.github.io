# Search by meaning

**Rule:** The site owner can search every synced map by meaning, not just by matching words. **Search** in the top bar or **/** opens a popup; Enter runs the search and lists up to 10 ideas, closest first, each with its path. Ideas that aren't related are left out: an idea needs a score of at least 0.30, and at least 70% of the best match's. If none qualify it says "No matching ideas." Picking one opens its map, unfolds whatever hides it (one undo step) and centers it. It only lists ideas; it doesn't write an answer. Visitors with a try-out link can search too, within limits: see [tryout.md](tryout.md). Everyone else sees no button, and **/** opens the shortcut list as before; **?** always does.

Ideas and questions are sent to Voyage (`voyage-4`) by the `search` Edge Function ([index.ts](../../supabase/functions/search/index.ts)), which answers **401** without a valid token and **403** to anyone not in `OWNER_IDS`, before any Voyage call. The page asks it to read new text after sign-in, 60 seconds after the last upload, and when the popup opens. The server works out which maps changed, so old maps need no separate step, and only changed ideas are sent. While maps are still waiting, the popup says so. Deleting a map removes its search data at once; the deleted row itself stays, so no device brings the map back. Maps made while signed out are never sent.

Run [search.test.js](search.test.js) **signed out** on http://localhost:8000/mindsea/. It uses a fake server in memory, never touches Supabase or Voyage, and restores browser storage and reloads when done. The server's text handling: `node --test supabase/functions/search/` from the repo root. Check 12–15 by hand, after applying [idea_search.sql](../../supabase/migrations/20261216120000_idea_search.sql) and deploying the function.

| # | Do | Expected |
|---|---|---|
| 1 | Not the owner | No Search button; / opens the shortcut list |
| 2 | Owner | Search button after Maps; / opens the popup with the cursor in the box, and no "/" typed |
| 3 | Maps are waiting to be read | Asked again until none are left; the popup says how many maps remain, then clears |
| 4 | Voyage is busy while reading | Stops asking for now |
| 5 | Search | One request with the question; ideas listed closest first with their paths; ideas no longer on this device are skipped |
| 6 | Pick an idea in another map, under a folded idea | Popup closes, that map opens, the fold opens, the idea is selected |
| 7 | Undo after 6 | The idea is folded again |
| 8 | Nothing matches | "No matching ideas." |
| 8b | Ask something the maps don't cover ("AI" on a travel map), or something only a few ideas are about | "No matching ideas."; or just the close ones, not 10 every time |
| 9 | Search is busy / broken | A short message for each; no results |
| 10 | Two searches, the first answers last | Only the second one's results show |
| 11 | Sign out (AI off) with the popup open | Popup closes; question and results are cleared; a late answer shows nothing |
| 12 | Call the function with no token, a made-up token, a non-owner's token | 401, 401, 403; no Voyage usage |
| 13 | Edit one idea, wait a minute | Only that idea and those under it are embedded again |
| 14 | Delete a map | Its rows in `idea_embeddings` and `map_index` are gone |
| 15 | 20–30 real questions, some in Chinese | The right idea is in the top 5 most of the time. Keep the questions out of git: the repo is public |
