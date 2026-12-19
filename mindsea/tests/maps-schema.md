# The maps table

**Rule:** Each signed-in account can read, add, change and delete only its own maps. Someone who isn't signed in (the page's public key) gets no rows and can't write. Deleting an account deletes its maps. A deleted map keeps only its id and time, and can't be brought back.

The table was made in the dashboard. [20261201000000_maps.sql](../../supabase/migrations/20261201000000_maps.sql) records it as it is on the live project (columns, primary key `(user_id, id)`, the foreign key to `auth.users` with `on delete cascade`, four row rules for `authenticated`, realtime). It changes nothing on the live project. Dated before the other migrations, so `supabase db push` needs `--include-all` if it ever reports it as out of order.

Live check (outside the browser, reads only): `LIVE=1 node --test supabase/functions/tables.live.test.mjs`. Case 4 is checked once by hand.

| # | Do | Expected |
|---|---|---|
| 1 | Read `maps` with the public key, not signed in | 200 and no rows |
| 2 | Read `policy_acceptances`, `idea_embeddings`, `map_index`, `tryout_links`, `tryout_usage` the same way | No rows, or refused |
| 3 | Add a map with the public key, not signed in | Refused |
| 4 | By hand, in the SQL editor: `select conname, pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.maps'::regclass;` and `select policyname, cmd, roles from pg_policies where tablename = 'maps';` | `maps_user_id_fkey … ON DELETE CASCADE`; four policies, all `{authenticated}`, all `auth.uid() = user_id` |
