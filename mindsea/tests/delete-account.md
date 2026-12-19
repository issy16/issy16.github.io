# Delete account

**Rule:** Signed in, the Account menu has **Delete account** under Sign out. It opens one box: "Delete account", "Delete your account and the maps synced to it?", and "This is final, on every device. Maps made in this browser without an account stay here.", with **Delete account** and **Cancel** (focused). Cancel, Esc or a click outside closes it and nothing is sent. **Delete account** asks the `account` Edge Function ([index.ts](../../supabase/functions/account/index.ts)) to delete the signed-in account. The function takes who it is only from the sign-in token, so an account can only delete itself; deleting the auth user removes its maps, search index, Terms and Privacy records and sessions through the database's cascades. If that fails, the box stays open and says "Couldn’t delete the account. Check your connection and try again." Once it's done, this browser forgets the account the way Sign out does (its maps, its tour record, the sign-in), the maps made without an account stay, and a toast says "Account deleted." No new consent dialogs.

Deploy the function before shipping the page: `supabase functions deploy account --no-verify-jwt`. Then run `LIVE=1 node --test supabase/functions/access.live.test.mjs` (case L5: the function refuses without a sign-in).

Run [delete-account.test.js](delete-account.test.js) **signed out** on http://localhost:8000/mindsea/. It uses a fake server in memory, never calls the real function, and restores browser storage and reloads when done. Check 7 by hand.

| # | Do | Expected |
|---|---|---|
| 1 | Signed in, open the Account menu | Delete account, under Sign out |
| 2 | Choose it | The box above; focus on Cancel; nothing sent |
| 3 | Cancel, and Esc | Closes; nothing sent; still signed in |
| 4 | Delete account, and the function fails | Box stays open with the message; button usable again; still signed in; the account's maps still in this browser |
| 5 | Delete account, and it works | One call to `account` with `{ op: 'delete' }`; signed out; the account's maps, tour record and sign-in are gone from this browser; maps made without an account stay; toast "Account deleted." |
| 6 | Signed out | No Account menu, so no Delete account |
| 7 | By hand, on the live site with a test account | The user is gone from Authentication › Users; `select count(*) from maps where user_id = '<id>'` and the same for `policy_acceptances` give 0 |
