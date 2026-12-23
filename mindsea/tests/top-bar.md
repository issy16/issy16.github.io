# Top bar order

**Rule:** Left to right, the top-bar buttons are **Maps, Tidy ▾, Fit, Auto, Dive mode, Save as ▾, Account**, then **?** at the end. The site owner (AI on) also has **Search** right after Maps. Signed out, **Sign in** takes Account's place, just before **?**. The Dive button reads **Dive mode** (shortcut D), and the shortcut list says "Dive mode: …". On phones the bar wraps onto two rows in the same order.

Run [top-bar.test.js](top-bar.test.js) to check cases 1–3.

| # | Check | Expected |
|---|---|---|
| 1 | Visible top-bar buttons, in order | Signed in: Maps, Tidy, Fit, Auto, Dive mode, Save as, Account, ?. Signed out: Maps, Tidy, Fit, Auto, Dive mode, Save as, Sign in, ?. With AI on: Search comes right after Maps |
| 2 | Dive button | Text "Dive mode" (the key shows in its hover title), still toggles Dive with D |
| 3 | Shortcut list (?) | The D row says "Dive mode: …" |
| 4 | By hand, phone width | Same order across the two rows; nothing cut off |

## Running the script
1. Serve the repo: `python3 -m http.server 8000`, then open `http://localhost:8000/mindsea/`.
2. Open DevTools → Console, paste the contents of `top-bar.test.js`, press Enter.
3. It prints PASS / FAIL for each case and a summary. Results are kept in `window.topBarResults`.
