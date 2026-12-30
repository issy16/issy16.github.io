# Connect page

**Rule:** **connect/** tells people how to connect an AI app to their maps: the connector address `https://mcp.mindsea.issy16.com/mcp` with a Copy button (never the old supabase.co address), steps for Claude, Claude Code and ChatGPT, a line for other MCP apps, what an app can and can't do, how to disconnect, and a help line with the contact address the Privacy Policy uses (privacy@issy16.com), so the page can serve as the support URL. It works signed out and looks like the Terms and Privacy pages. Account › Connected apps links to it ("How to connect an app", new tab). Only apps tried with the live connector get their own steps.

Run [connect-page.test.js](connect-page.test.js) on http://localhost:8000/mindsea/, signed in or out (it opens the page in a hidden frame and changes nothing). Check H1–H3 by hand. Connecting itself is in [oauth-connect.md](oauth-connect.md).

| # | Do | Expected |
|---|---|---|
| 1 | Look at the Connected apps box | "How to connect an app" goes to `connect/` in a new tab |
| 2 | Open connect/ | Title "Connect an AI app"; the address is the hosted MCP's; the Claude Code command uses the same address |
| 3 | Copy the address, then the command | The exact text is copied; the button says "Copied", then "Copy" again |
| 4 | Copy where the browser refuses | The text is selected; the button says "Selected" |
| 5 | Read "What it can do" and "Disconnect" | Can't delete maps or the account; Account › Connected apps › Disconnect |
| 6 | 375px wide | No sideways scroll |
| 7 | Read the whole page | No supabase.co address anywhere; `https://mcp.mindsea.issy16.com/mcp` is shown |
| 8 | Read the ChatGPT steps | chatgpt.com/plugins, +, Add custom MCP server, I understand and want to continue, Create |
| 9 | Read the end of the page | "Need help? Email privacy@issy16.com." with a mailto link |
| H1 | Follow the Claude steps on the live site | The menu names match Claude's; Mindsea connects |
| H2 | Follow the Claude Code steps | `/mcp` shows mindsea connected |
| H3 | Follow the ChatGPT steps on the live site | The menu names match ChatGPT's; Mindsea connects |
