# AI is owner-only (apart from try-out links)

**Rule:** Only accounts listed in the `OWNER_IDS` secret can use the `ai` function. Visitors with a try-out link go through a separate function with its own limits: see [tryout.md](tryout.md). Everything below is without a try-out link. The check runs on the server: the `ai` Edge Function (`supabase/functions/ai/index.ts`) gets the caller from their signed Supabase token (`auth.getUser`), never from the request body. It answers **401** with no token or a bad one, and **403** for any signed-in account not in `OWNER_IDS`. Both answers come before any call to Anthropic. The page only mirrors the result: `<html data-ai="on">` for the owner (or a working try-out link), `data-ai="off"` otherwise (signed out, another account, function down). Anything AI-only on the page shows only under `data-ai="on"`.

Run [owner-only.test.js](owner-only.test.js) in the console on http://localhost:8000/mindsea/. Cases 3–5 need the function deployed; until then they are reported as SKIP. Case 2 needs you signed in. Check 6–7 by hand.

| # | Do | Expected |
|---|---|---|
| 1 | Signed out, load the page | `data-ai="off"` |
| 2 | Signed in | `data-ai` matches the server: `on` if the function says owner, else `off` |
| 3 | Call the function with no `Authorization` | 401, `sign_in` |
| 4 | Call it with a made-up token | 401, `bad_token` |
| 5 | Signed in, call `{op:"check"}` with your own token | Owner: 200 `{owner:true}`. Anyone else: 403 `not_owner` |
| 6 | Sign in with a second (non-owner) account | `data-ai="off"`; Supabase function logs show 403, and the Anthropic Console shows no new usage |
| 7 | Owner signs out | `data-ai="off"` at once |
