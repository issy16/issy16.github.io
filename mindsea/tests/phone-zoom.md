# Phone: no page zoom, canvas fills the screen

**Rule:** On a phone, pinching or double-tapping the toolbar, dock or tour card does not zoom the page. Only the map zooms (pinch on the canvas). Page zoom used to shrink the sea canvas (a dark strip on the right after zooming back out) and pull the tour's dashed ring off its button. How: `touch-action: pan-x pan-y` on `body` (Chrome, Android), and Safari's `gesturestart/change/end` are cancelled. The viewport tag has `maximum-scale=1`: without it iOS zooms in when an idea's 14px text gets focus for editing, and with page pinch blocked you could not zoom back out. The sea canvas is sized from the layout viewport (`documentElement.clientWidth/Height`) at `100%`, never from `innerWidth`.

Run [phone-zoom.test.js](phone-zoom.test.js) in the console on http://localhost:8000/mindsea/, at any size (best at the 375×812 mobile preset). Check 5–6 by hand on a real phone.

| # | Do | Expected |
|---|---|---|
| 1 | Read `body` touch-action | `pan-x pan-y` |
| 2 | Map canvas (`#stage`) touch-action | `none` (the map handles its own pinch) |
| 3 | Fire a cancelable `gesturestart` | Default prevented |
| 4 | Compare the sea canvas with the window | Canvas box covers the whole layout viewport, no strip |
| 4b | Read the viewport meta tag | Has `maximum-scale=1`, so iOS does not auto-zoom when you edit an idea (its text is under 16px) |
| 5 | Phone: pinch on the top bar or the tour card | Page does not zoom; pinch on the map zooms the map |
| 6 | Phone: run the tour, step through | The dashed ring stays on each step's button |
