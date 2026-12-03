# Mindsea look: the fixed spec

The look is fixed. A change to anything below needs to be asked for. After any visual change:

1. Run [ui-look.test.js](ui-look.test.js). Every check must pass. If a value changed on purpose, update it here and in the script in the same commit.
2. Look at the change at real size and at 2×, freezing demo animations at key frames.
3. Compare it with what the site really does (cursors, colors, idea style), and show the screenshot before shipping.

## App
| Item | Value |
|---|---|
| Colors | pink `#ff5c97`, pink-2 `#a9396b`, ink `#e8ecf8`, muted `#8392b5`, panel `#0d1528`, panel-2 `#131e38`, line `#2d3c60`, sea `#050914` |
| Fonts | labels Silkscreen, text IBM Plex Mono, body IBM Plex Sans |
| Top-bar buttons | Silkscreen 12px, radius 4px, padding 6px 10px |
| Map ideas | Silkscreen, radius 3px, 1px border |

## Tour card (Coral theme)

The script turns AI off for its run (and puts it back), so it checks the 7-card tour even when you're signed in as the owner. The AI card is in [tour-ai.md](tour-ai.md).

| Item | Value |
|---|---|
| Card | 320px wide, radius 16px, coral border `#ff9b6e`, background `#2a1a22`, text `#fff1ea`, padding 12px, z-index 38 |
| Position | Centered under the top bar; same size and place on every card, so Next / Back never move |
| Welcome title | "Welcome to Mindsea", Silkscreen 20px, centered, no text; button "Start" |
| Step titles | Silkscreen 12px, coral, uppercase |
| Step text | IBM Plex Mono 13px / 19.5px |
| Buttons | pills (radius 999px), 11px; Next/Done filled coral with dark text; Skip/Back outlined `#5a3540`, text `#c9a89a` |
| Demo box | 96px high, radius 10px, sea background, border `#5a3540` |
| Demo ideas | same style as the map: Silkscreen 11px, radius 3px; central idea pink |
| Key chips | 10px, radius 4px |
| Target ring | dashed 2px coral, radius 12px |
| Cards | Welcome · Name an idea · Add a branch · Add a sibling · Move around · Your maps · You're set (Done) |

## Demo cursors (match what the site shows on macOS)
The hands are traced from the macOS cursors (our own paths, drawn on their 32-point canvas), not copied. They have the macOS shadow: 0 1px 0.8px at 50% black.

| Where | Cursor | Size | Hotspot |
|---|---|---|---|
| Moving over the sea | black arrow, white rim | 18×20 | tip |
| Over a button | pointing hand | 32×32 | fingertip (13, 8) |
| Over an idea | open hand | 32×32 | center (16, 16) |
| Dragging the sea | closed hand (the site's `grabbing`) | 32×32 | center (16, 16) |
| Zooming | black arrow | 18×20 | tip |
