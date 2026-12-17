# Sync: deleted maps stay deleted

**Rule:** A deletion is final. A deleted map never comes back from any other copy: not an older one, not one edited after the deletion, not one from a device whose clock runs ahead, not one from another tab. A server deletion always removes the local copy; a deletion made here always goes up, stamped newer than the server's live copy so older versions of the app take it too. The server also refuses to make a deleted row live again ([maps_deleted_is_final.sql](../../supabase/migrations/20261204120000_maps_deleted_is_final.sql)). Every upload compares with the server first: if the server's copy (an edit or a deletion) is newer, the device takes it instead of overwriting it. A device uploads nothing until it has pulled the server's copy once after signing in. Signing in from guest moves in no guest map unless the person adds it (see [sign-in-guest.md](sign-in-guest.md)). The blank map made when every map is gone is a sample: it never uploads until someone writes in it, so each device stops adding its own "Central idea". Sign out → No is blocked while a deletion hasn't reached the server, like an unsent edit, and says "N changes haven't reached the server yet".

Run [sync-delete.test.js](sync-delete.test.js) **signed out** on http://localhost:8000/mindsea/. It uses a fake server in memory, never touches Supabase, and restores browser storage and reloads when done. Cases 6–7 moved to [sign-in-guest.md](sign-in-guest.md). Check 9 by hand. Apply the SQL once in the Supabase SQL editor (or `supabase db push`); by hand, an upsert of `deleted: false` over a deleted row leaves it deleted.

| # | Do | Expected |
|---|---|---|
| 1 | Signed in, a map changed, nothing pulled yet | Nothing is uploaded |
| 2 | This device has an old copy marked unsent; the server has a newer deletion | Not uploaded; the map is removed here and keeps its tombstone; the server row stays deleted |
| 3 | Pull with a newer deletion on the server | Map removed here; nothing re-uploaded |
| 4 | This device edited the map after the server's deletion | Not uploaded; removed here (the deletion wins) |
| 10 | Pull: the server's deletion is older than this device's copy (clock skew) | Removed here; tombstone kept; nothing uploads live |
| 11 | Pull: a live row on the server for a map deleted here | Stays deleted here; the deletion re-uploads stamped newer than the live row |
| 12 | Another tab of this account saves a deletion | This tab drops the map and keeps the tombstone, so its next save can't write it back |
| 5 | Sign in from guest with a guest map the account has deleted | The guest map isn't moved in |
| 8 | An untouched blank map is marked unsent | Not uploaded; no longer marked |
| 9 | Offline: delete a map, Sign out → No | Blocked: "1 change hasn't reached the server yet…"; still signed in |
