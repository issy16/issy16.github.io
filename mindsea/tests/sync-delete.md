# Sync: deleted maps stay deleted

**Rule:** A map deleted on one device never comes back from another device's older copy. Every upload compares with the server first: if the server's copy (an edit or a deletion) is newer, the device takes it instead of overwriting it. A device uploads nothing until it has pulled the server's copy once after signing in. Signing in from guest never moves in a guest map the account has deleted, nor a map nobody wrote: an untouched blank, or one holding only what the tour's Next fills in (Central idea / Trip to Japan, Food, Temples). The blank map made when every map is gone is a sample: it never uploads until someone writes in it, so each device stops adding its own "Central idea". Sign out → No is blocked while a deletion hasn't reached the server, like an unsent edit, and says "N changes haven't reached the server yet".

Run [sync-delete.test.js](sync-delete.test.js) **signed out** on http://localhost:8000/mindsea/. It uses a fake server in memory, never touches Supabase, and restores browser storage and reloads when done. Check 9 by hand.

| # | Do | Expected |
|---|---|---|
| 1 | Signed in, a map changed, nothing pulled yet | Nothing is uploaded |
| 2 | This device has an old copy marked unsent; the server has a newer deletion | Not uploaded; the map is removed here and keeps its tombstone; the server row stays deleted |
| 3 | Pull with a newer deletion on the server | Map removed here; nothing re-uploaded |
| 4 | This device edited the map after the server's deletion | Uploaded as live (the newer change wins) |
| 5 | Sign in from guest with a guest map the account has deleted | The guest map isn't moved in |
| 6 | Sign in from guest with a tour-made map (Trip to Japan, Food, Temples) and a blank one | Neither is moved in |
| 7 | Sign in from guest with a map someone wrote in | Moved in and marked to upload |
| 8 | An untouched blank map is marked unsent | Not uploaded; no longer marked |
| 9 | Offline: delete a map, Sign out → No | Blocked: "1 change hasn't reached the server yet…"; still signed in |
