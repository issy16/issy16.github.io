# Map limits

**Rule:** An account keeps up to **100 KB in a map** and **30 maps**. The same for the page (signed in or not) and AI apps. The database enforces it for accounts (`supabase/migrations/20261224130000_map_limits.sql`); the page checks first and says why.
- **Size:** the map's saved data as the database writes it, 102,400 bytes. About 600 ordinary ideas. Text that would overfill a map isn't saved: it stays in the editor, like an idea over 200 characters. Adding text stops 2 KB early, so colors, links and moved ideas still save in a full map. A map already over can always be made smaller.
- **Maps:** deleted maps and an untouched blank don't count. New map and imports are refused at 30. A backup is added whole or not at all.
- **Sync:** if the server still refuses a map (two devices at once), only that map waits in this browser. Everything else syncs, the Account menu says "1 map isn’t synced: over the limit", and it's tried again once it changes, a map is deleted, or at the next check.
- **Maps made while signed out** are added only if they all fit; otherwise they stay in this browser.

Run [map-limits.test.js](map-limits.test.js) signed out on http://localhost:8000/mindsea/. It uses a fake server in memory, restores browser storage and reloads. The server's side: `supabase/tests/run-local.sh` (O22–O25). AI apps: `cd mindsea-mcp && npm test`.

**Deploy order:** this page first, the migration after. An older page takes a refusal for being offline.

| # | Do | Expected |
|---|---|---|
| 1 | Measure a map with quotes, line breaks, Chinese and an emoji | Same number of bytes as the database: 278 |
| 2 | Import an outline over 100 KB | Refused; says its size; no map added |
| 3 | Import one of about 97 KB, then type a long new idea | Not saved: still editing, text kept, "This map is full (100 KB)…" |
| 4 | After case 3, clear the text and press Esc | The new idea is dropped; the map is as before |
| 5 | In the full map, shorten an idea | Saved |
| 6 | AI Expand in the full map | Nothing added; the reason is kept for the toast |
| 7 | 30 maps, press New map | Refused; "You have 30 maps, and an account holds up to 30…" |
| 8 | 29 maps, import a backup of 2 | Refused whole; still 29 |
| 9 | 29 maps, import a backup of 1 | Added; 30 |
| 10 | Sync three maps, one too big for the server | The other two upload; the big one stays, marked not uploaded; the Account menu says so |
| 11 | Sync again with nothing changed | The refused map isn't sent again |
| 12 | Make it smaller and sync | It uploads; the menu says Synced |
| 13 | Server full; delete a map and add one in the same sync | The deletion goes first; both are taken |
| 14 | Any other server error | Offline, as before; everything stays marked |
| 15 | 29 maps in the account, 2 made while signed out, Add | Refused with the reason; both still in this browser |
