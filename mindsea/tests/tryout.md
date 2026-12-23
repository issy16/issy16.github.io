# Try-out links

**Rule:** AI Expand and Search are only for the owner (tw.isabel@gmail.com's account, checked by the server) and for browsers that opened a working try-out link. Everyone else, signed in or not, gets neither. Someone without an account can try AI Expand and Search by opening `/mindsea/?try=<code>`. The code is remembered in that browser, so a reload without it still works. With a working code the AI Expand and Search buttons show, and a sample map, "Trip to Taiwan", opens once, next to any maps already there (an untouched blank map from a first visit is replaced). Nothing pops up on opening: no toast, and the tour doesn't start by itself (? still has it). Signing in or out doesn't change a try-out, in either order: a signed-in account that isn't the owner uses it the same way, but gets no sample map. The code stays in the browser after Sign out. A missing, wrong or switched-off code gives the normal app without AI.

**Search asks once.** Voyage may train on the text it receives (the owner chose to allow this rather than pay to turn it off in Atlas). So a visitor's first Search shows, instead of the search box: "Search sends your question and your ideas to Voyage AI to find matches. Voyage may use them to train its AI models. Leave out anything private." with **OK, search** and **Not now**. Nothing is sent until OK; OK is remembered in that browser (`mindsea:search-ok`; like the try-out code, it stays after Sign out). The popup then keeps the line "Your ideas are sent to Voyage AI, which may train on them." The owner never sees the notice. Two switches turn visitors' Search off again: `SEARCH_ON` in the function (then it answers 403 `search_off` before counting or sending anything) and `tryout.search` in the page.

**Asked before the first AI Expand.** A visitor's first Expand opens "Send this map to AI?", which says the map's text goes to Anthropic (Claude) and links to the Privacy Policy. Nothing is sent until they choose **Send and expand**. The answer is remembered in that browser. The owner isn't asked.

The page never says how many uses are left. Only when they run out does it say so, kindly:

| Limit | Message |
|---|---|
| This visitor's Expands | The sea is sleepy now. Come back tomorrow for more ideas ~ |
| This visitor's searches | The little fish are tired from searching. Come back tomorrow ~ |
| The link's, or everyone's, for the day | So many visitors today! The sea needs a nap. See you tomorrow ~ |

**Limits** are counted by the server, before any paid call: 5 Expands and 10 searches per visitor, 25 and 50 per link (can be changed per link), 50 and 100 for everyone together, per day in Taiwan time. A visitor is a network address, so people in one office share. The `tryout` Edge Function ([index.ts](../../supabase/functions/tryout/index.ts)) takes only a map outline, or a question with ideas; the prompt, model and shape of the answer are fixed there. Each search is one Voyage request, so the free Voyage limit (3 a minute, shared with the owner) allows about 3 searches a minute. It stores counts and a daily hash of the address, never map text. The owner never goes through it.

**Counts are kept 90 days.** A pg_cron job (`mindsea-tryout-forget`, every day at 03:15 Taiwan time) deletes `tryout_usage` rows more than 90 days old ([tryout_forget.sql](../../supabase/migrations/20261219130000_tryout_forget.sql)). The Privacy Policy states this period, so change both together.

**Links** are made in the Supabase SQL editor (see the top of [tryout.sql](../../supabase/migrations/20261217120000_tryout.sql)): `select create_tryout_link('Company name');`. Keep codes out of git: the repo is public.

Run [tryout.test.js](tryout.test.js) **signed out** on http://localhost:8000/mindsea/ (without `?try=`). It uses a fake server in memory, never calls AI, and restores browser storage and reloads when done. The server's rules: `node --test supabase/functions/` from the repo root. Check 13–19 by hand after deploying. After every function deploy, also run `LIVE=1 node --test supabase/functions/access.live.test.mjs`: it asks the live functions for AI with no code, a made-up code, no sign-in and a made-up sign-in, and each must be refused (cases L1–L4). Nothing reaches Anthropic or Voyage and nothing is counted.

| # | Do | Expected |
|---|---|---|
| 1 | No code | No AI Expand or Search button, / opens the shortcut list; Expand and Search send nothing; no function is called |
| 1b | Signed in, not the owner, no code | The same: no AI |
| 1c | Signed in (not the owner), then a working code; and a code first, then signed in | AI Expand and Search through `tryout`; no sample map while signed in |
| 2 | Wrong code | No AI Expand, no sample map; the code is forgotten |
| 3 | Working code, first time | AI Expand shows; "Trip to Taiwan" opens with "Before we go" folded; the untouched blank map is gone, other maps stay; no toast, no tour |
| 4 | Come back with the same code | AI Expand shows; no second sample |
| 4b | First Expand; Cancel or Esc | Asks first; nothing is sent; asks again next time |
| 5 | Send and expand | One request holding only the code and the outline; new ideas under it; an idea already in the map is skipped; no message about uses left |
| 6 | Undo once after 5 | All the new ideas are gone |
| 7a | First Search (button or /) | The Voyage notice, no search box; nothing is sent. Not now closes and asks again next time; OK shows the box, focused, and isn't asked again |
| 7 | Search | One request with the question and every idea with its path, the open map first; only related ideas are listed (same cutoff as [search.md](search.md)), and they open the right idea; the popup says ideas go to Voyage AI, which may train on them |
| 8 | Each limit | The message above, in a toast for Expand and in the popup for Search; nothing is added |
| 9 | AI is busy or broken | The usual short messages |
| 10 | The link is switched off while in use | AI Expand goes away |
| 11 | Sign in state drops (no account) | The try-out stays on |
| 12 | Owner with a try-out code | Uses `ai` and `search`, never `tryout` |
| 12b | A map with more than 300 ideas, or a very long outline | Search sends at most 300 ideas, the open map's first, and shows only the usual line about Voyage AI; the outline stays within 20,000 characters and still marks the idea |
| 13 | Real link, signed out | A real Expand works; the first Search asks, then a real search finds related ideas, and `tryout_report` counts one search |
| 13b | The same question on the sample map through `tryout`, and as the owner on a copy of that map | The same ideas at the top, in nearly the same order |
| 14 | 20 Expand requests at once from one place | At most 5 go through |
| 15 | Send made-up `x-forwarded-for` and `cf-connecting-ip` headers | The count doesn't start over |
| 16 | Add `system`, `messages` or `model` to the request | No effect |
| 17 | `update tryout_links set enabled = false …` | The next request answers 403 `link_off` |
| 18 | With the public key, read `tryout_links` or call `tryout_take` | Permission denied |
| 19 | Owner, signed in | Expand and Search work; `tryout_report` doesn't change |
| 20 | By hand, after applying the migration, in the SQL editor: `select jobname, schedule, command from cron.job;` then `select public.tryout_forget();` | One job `mindsea-tryout-forget`, `15 19 * * *`; the function returns how many old rows it deleted (0 until rows are 90 days old), and `select min(day) from tryout_usage;` is never more than 90 days ago |
