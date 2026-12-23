# Moving to mindsea.issy16.com

**Rule:** Mindsea's new address is https://mindsea.issy16.com. Browser storage belongs to one address, so maps kept in a browser at the old address (issy16.github.io/mindsea) can't follow by themselves. From switch-over day (`MOVED = true` in index.html), opening the old address does one of two things:

- **Nothing to bring:** it forwards straight to the new address, keeping the rest of the link (a try-out code `?try=…`, for example).
- **Maps to bring:** it forwards with them packed into the link's `#` part (gzip, then base64url). Browsers never send that part to a server. The new address takes them in only when the old address sent the visitor there (`document.referrer`), wipes the `#` part from the address bar and history at once, and says "N maps moved here from the old address." No tour opens on top. From then on the old address just forwards (`mindsea:moved`).
- **Too much for a link** (over a million characters packed, or a browser without gzip streams): a dialog, "Mindsea has moved", says how many maps can come along. **Take my maps there** opens the new address in a tab and hands them over with `postMessage`. The old page then says how many arrived. **Not now** keeps working at the old address, and the dialog comes back next time.

What goes along: maps made while signed out (`mindsea:v1`), an account's changes and deletions that weren't sent yet (only those: the rest is in the account), and small settings such as whether the tour was seen. What never goes: the sign-in session, which account was active, the mark for agreeing to the Terms, and anything that isn't Mindsea's. You sign in again at the new address. Unsent account changes wait in that account's copy and are sent when that account signs in.

At the new address nothing is replaced by an older copy: a newer copy of the same map stays, a map deleted there doesn't come back, and settings already there stay. The old address keeps its copy.

Both ways check the other side's exact address: the link only counts when it came from the old address, and with `postMessage` the target origin is fixed and the receiver accepts only the old address, and only from the tab that opened it. A link with maps typed in, or sent from any other site, is ignored.

Cloudflare also sends security headers from `mindsea/_headers`: no framing by other sites, no MIME sniffing, no referrer, no camera/mic/location, HTTPS only. The page's own Content-Security-Policy stays in its `<meta>` tag. There's no Cross-Origin-Opener-Policy, because the hand-over needs the new tab to answer the tab that opened it.

**Run:** paste `move.test.js` into the console on http://localhost:8000/mindsea/ (cases 1–8). Cases 9–11 are by hand, with http://localhost:8000 standing in for the old address and http://127.0.0.1:8000 for the new one (`?movetest`, which only works on those two).

| # | Do | Expected |
|---|---|---|
| 1 | Open the page before switch-over | No dialog, no forwarding |
| 2 | Collect with 2 signed-out maps + a blank one, an account with one unsent change and a deletion, another account with nothing unsent, the session and other keys | Count 3; signed-out maps go; only the unsent change and deletion go; nothing from the synced account; session, active account, moved flag, Terms mark, other keys stay |
| 3 | Take it into an empty browser, then again | Everything arrives; count 3; the second time adds nothing |
| 4 | Take it where a newer copy, an older copy, a deleted map and a map of its own already are | Newer kept, older replaced, deleted stays deleted, own map stays; count only what changed |
| 5 | Take settings that are already set, plus a session, an active account, a Terms mark, another site's key and a broken store | Existing settings stay; the rest is ignored |
| 6 | Take maps where only a blank map is open | The map last open at the old address is shown; the untouched starter map goes |
| 7 | Forward a link with `?try=…#…` | Same code and hash at the new address |
| 7b | Pack maps with non-English text | Only link-safe characters; unpacks to the same maps |
| 8 | Post a hand-over from any other page | Ignored |
| 9 (by hand) | On http://localhost:8000/mindsea/?movetest with signed-out maps | Forwards to 127.0.0.1 with the maps, toast "N maps moved here from the old address.", no `#` part left, no tour on top |
| 10 (by hand) | Open http://localhost:8000/mindsea/?movetest again | Forwards with nothing attached |
| 11 (by hand) | Open http://127.0.0.1:8000/mindsea/?movetest#mindsea-handover=… typed in (no old address before it) | Nothing added; the `#` part is wiped |
| 12 (by hand, real browser) | With `MOVE_LINK_MAX` set very low: **Take my maps there**, then pop-ups blocked | New tab gets the maps, old tab says "Done: N maps…"; blocked pop-ups: says so and keeps the maps |

## Switch-over day (not done yet)

1. Deploy the `ai`, `search` and `tryout` functions with `https://mindsea.issy16.com` allowed (done on this branch; needs the deploy).
2. Supabase → Authentication → URL Configuration: Site URL `https://mindsea.issy16.com/`; keep `https://issy16.github.io/mindsea/` in Redirect URLs.
3. Set `MOVED = true`, merge to `main`, push.
4. Point the portfolio's links (root `index.html` "Open the app", `README.md`) to https://mindsea.issy16.com.
5. About 30 days later: remove the old redirect URL in Supabase and `https://issy16.github.io` from the functions' ORIGINS, before moving the portfolio to issy16.com.
