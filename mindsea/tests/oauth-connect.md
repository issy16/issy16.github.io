# Connect an AI app (hosted MCP)

**Rule:** Anyone with a Mindsea account can connect Claude (or another MCP client) to their own maps by adding `https://mcp.mindsea.issy16.com/mcp` as a custom connector. (The Edge Function's own supabase.co address answers 410 and names this one; apps connected through it have to connect again.) The client is sent to Supabase Auth's OAuth 2.1 server, which sends the person to **oauth/consent/**. Signed out, or with new Terms to accept, that page says so and links to Mindsea (`?signin` opens the Sign in dialog); once signed in with nothing to accept, Mindsea goes straight back to the consent page. The consent page shows "Connect *App*", "*App* wants to use your Mindsea maps.", what it can do (read maps; create maps, and add, change, move and delete ideas), what it can't (delete maps or the account), that what it reads goes to that app, and **Allow** (focused) / **Deny**. Either one returns the person to the app. An app allowed before is sent back without asking.

The app's token reaches only `maps` (database rules in `20261221120000_oauth_scope.sql`): it can't delete a map, mark one deleted or save one without its center idea, can't touch the search index or Terms records, and `account`, `ai` and `search` answer 403 to it. Access ends as soon as the person disconnects the app: every MCP request is checked with Supabase Auth, and the database accepts an app's token only while its session exists (`20261223120000_oauth_session_live.sql`), so a token issued earlier is no use for calling the database directly either. The MCP takes only tokens issued to a connected app, not an ordinary sign-in. If Supabase Auth can't answer, the MCP says 503 and the app keeps its connection.

The Account menu lists **Connected apps** first (then Sign out, Delete account). It opens "Connected apps" with each app and a **Disconnect** button, or "No apps are connected to your maps." Under the list, "How to connect an app" opens the [connect page](connect-page.md). Disconnect removes the app's access at once; if it fails, the row stays and the box says "Couldn’t disconnect it. Check your connection and try again."

Run [oauth-connect.test.js](oauth-connect.test.js) **signed out** on http://localhost:8000/mindsea/ (fake server in memory; restores storage and reloads). The MCP server's own tests: `cd mindsea-mcp && npm test` (src/http.ts and src/verify.ts: sign-in challenge, metadata, each token sees only its own maps, disconnected apps, Auth down). Live checks after deploy: `LIVE=1 node --test supabase/functions/access.live.test.mjs` (L6–L9). The database rules for app tokens, writes included: `supabase/tests/run-local.sh` (O1–O20, in a throwaway database on this computer), or on the live project `supabase db query --remote -f supabase/tests/oauth-scope.sql` (everything rolled back); this replaces H6–H7. Check H1–H11 by hand.

| # | Do | Expected |
|---|---|---|
| 1 | Signed in, open the Account menu | Items: Connected apps, Sign out, Delete account |
| 2 | Connected apps, and the list can't load | Box open; "Couldn’t load the list. Check your connection and try again." |
| 3 | Connected apps, none connected | "No apps are connected to your maps."; no rows |
| 4 | Two apps connected | Their names, each with Disconnect; focus on the first Disconnect |
| 5 | Disconnect, and it fails | Row stays; button usable again; the message above |
| 6 | Disconnect both | `revokeGrant({ clientId })` per app; rows go; then "No apps are connected to your maps." |
| 7 | Back from signing in for the consent page, Terms still to accept | Stays in Mindsea; the return is kept |
| 8 | Terms settled | Goes to `oauth/consent/?authorization_id=<id>` once; the return is cleared |
| 9 | A return that isn't a valid id | Cleared; goes nowhere |
| H1 | Live: add the connector in Claude (Settings › Connectors › Add custom connector), signed out of Mindsea | Consent page says to sign in; Sign in opens Mindsea's Sign in dialog; after Google, back on the consent page with "Connect Claude" |
| H2 | Allow | Back in Claude, connected; `list_maps` shows your maps; a change shows live in an open Mindsea tab |
| H3 | Deny (another try) | Back in Claude, not connected |
| H4 | New account through H1 | Mindsea asks to agree to the Terms first (sign-in dialog), then the consent page |
| H5 | Disconnect in Connected apps, then call a tool in Claude | The tool fails as not signed in; Claude offers to connect again |
| H6 | SQL editor, as an OAuth token: `set local role authenticated; set local request.jwt.claims = '{"sub":"<your id>","role":"authenticated","client_id":"x"}';` then `update maps set deleted = true where id = '<id>'`, `delete from maps where id = '<id>'`, `select count(*) from idea_embeddings`, `select count(*) from policy_acceptances` (in a transaction, then `rollback`) | Update 0 rows / refused, delete 0 rows, both counts 0 |
| H7 | Same, without `client_id` | Everything works as before (the app's own sign-in is unaffected) |
| H8 | Open oauth/consent/ with no or a made-up `authorization_id` | "This page opens when an app asks to connect to Mindsea…" / "This request has expired or was already used…" |
| H9 | Leave a connected app alone for over an hour, then call a tool | Works without signing in again: the app traded its refresh token for a new sign-in |
| H10 | Two apps connected; disconnect one | That one fails on its next call; the other, and Mindsea itself, stay signed in |
| H11 | ChatGPT: disconnect it in Mindsea, then ask it for your maps within the hour | It offers to connect again. After an hour its sign-in has run out and it may only say "Internal error": reconnect in ChatGPT's Settings › Plugins |
