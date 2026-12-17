# Try-out links

**Rule:** Someone without an account can try AI Expand and Search by opening `/mindsea/?try=<code>`. The code is remembered in that browser, so a reload without it still works. With a working code the AI Expand and Search buttons show, and a sample map, "Trip to Taiwan", opens once, next to any maps already there (an untouched blank map from a first visit is replaced). Nothing pops up on opening: no toast, and the tour doesn't start by itself (? still has it). Someone already signed in gets the buttons but not the sample. A missing, wrong or switched-off code gives the normal app without AI.

The page never says how many uses are left. Only when they run out does it say so, kindly:

| Limit | Message |
|---|---|
| This visitor's Expands | The sea is sleepy now. Come back tomorrow for more ideas ~ |
| This visitor's searches | The little fish are tired from searching. Come back tomorrow ~ |
| The link's, or everyone's, for the day | So many visitors today! The sea needs a nap. See you tomorrow ~ |

**Limits** are counted by the server, before any paid call: 5 Expands and 10 searches per visitor, 25 and 50 per link (can be changed per link), 50 and 100 for everyone together, per day in Taiwan time. A visitor is a network address, so people in one office share. The `tryout` Edge Function ([index.ts](../../supabase/functions/tryout/index.ts)) takes only a map outline, or a question with ideas; the prompt, model and shape of the answer are fixed there. Each search is one Voyage request, so the free Voyage limit (3 a minute, shared with the owner) allows about 3 searches a minute. It stores counts and a daily hash of the address, never map text. The owner never goes through it.

**Links** are made in the Supabase SQL editor (see the top of [tryout.sql](../../supabase/migrations/20261217120000_tryout.sql)): `select create_tryout_link('Company name');`. Keep codes out of git: the repo is public.

Run [tryout.test.js](tryout.test.js) **signed out** on http://localhost:8000/mindsea/ (without `?try=`). It uses a fake server in memory, never calls AI, and restores browser storage and reloads when done. The server's rules: `node --test supabase/functions/` from the repo root. Check 13–19 by hand after deploying.

| # | Do | Expected |
|---|---|---|
| 1 | No code | No AI buttons; the function isn't called |
| 2 | Wrong code | No AI buttons, no sample map; the code is forgotten |
| 3 | Working code, first time | AI buttons show; "Trip to Taiwan" opens with "Before we go" folded; the untouched blank map is gone, other maps stay; no toast, no tour |
| 4 | Come back with the same code | AI buttons show; no second sample |
| 5 | Expand an idea | One request holding only the code and the outline; new ideas under it; an idea already in the map is skipped; no message about uses left |
| 6 | Undo once after 5 | All the new ideas are gone |
| 7 | Search | One request with the question and every idea with its path, the open map first; only related ideas are listed (same cutoff as [search.md](search.md)), and they open the right idea; the popup says ideas are sent to AI services |
| 8 | Each limit | The message above, in a toast for Expand and in the popup for Search; nothing is added |
| 9 | AI is busy or broken | The usual short messages |
| 10 | The link is switched off while in use | AI buttons go away |
| 11 | Sign in state drops (no account) | The try-out stays on |
| 12 | Owner with a try-out code | Uses `ai` and `search`, never `tryout` |
| 12b | A map with more than 300 ideas, or a very long outline | Search sends at most 300 ideas, the open map's first, and shows only the usual line about AI services; the outline stays within 20,000 characters and still marks the idea |
| 13 | Real link, signed out | A real Expand and a real Search work |
| 13b | The same question on the sample map through `tryout`, and as the owner on a copy of that map | The same ideas at the top, in nearly the same order |
| 14 | 20 Expand requests at once from one place | At most 5 go through |
| 15 | Send made-up `x-forwarded-for` and `cf-connecting-ip` headers | The count doesn't start over |
| 16 | Add `system`, `messages` or `model` to the request | No effect |
| 17 | `update tryout_links set enabled = false …` | The next request answers 403 `link_off` |
| 18 | With the public key, read `tryout_links` or call `tryout_take` | Permission denied |
| 19 | Owner, signed in | Expand and Search work; `tryout_report` doesn't change |
