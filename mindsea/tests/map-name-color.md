# Map names and stored colors

**Rule:** A map's name is the first 80 characters of its center idea, on one line. The center idea keeps its full text. The cut falls between whole characters, so an emoji is never split. A color read from a synced or imported map must be a CSS hex color (3, 4, 6 or 8 digits). It is kept as `#rrggbb`, and transparency is dropped. Anything else is ignored, and the idea takes its branch's color. The MCP server follows the same rules (`cd mindsea-mcp && npm test` compares the two).

Run [map-name-color.test.js](map-name-color.test.js) **signed out** on http://localhost:8000/mindsea/. It uses a fake server in memory, restores browser storage and reloads when done.

| # | Do | Expected |
|---|---|---|
| 1 | Sync a map with colors `#abc`, `#ABCD`, `#12AB56`, `#12ab5678` | Kept as `#aabbcc`, `#aabbcc`, `#12ab56`, `#12ab56` |
| 2 | Sync a map with colors `#12`, `#12345`, `#1234567`, `red` | Ignored: no color stored |
| 3 | Import a backup whose center idea has 109 characters | Name is the first 80; the center idea has all 109 |
| 4 | Import a backup whose center idea has an emoji as character 80 | Name ends with the whole emoji |
| 5 | Sync a map whose name has an emoji across position 120 | Name isn't cut inside the emoji |
| 6 | Open the map from 1 and 2 | An idea with an ignored color shows its branch's color |
