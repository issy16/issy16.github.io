# mcp.mindsea.issy16.com

The public address of the hosted Mindsea MCP server: `https://mcp.mindsea.issy16.com/mcp`.

ChatGPT or another client → this Worker (address, OpenAI's ownership check, rate limits) → Supabase Edge Function `mcp` (sign-in check, tools) → the person's own maps.

The function's direct address, `https://wrjmzbpbfstrxcveqked.supabase.co/functions/v1/mcp`, has no rate limit, so it answers 410 and names the public one. The function knows a request came through this Worker by a secret both hold, `MCP_GATEWAY_KEY`. If either side is missing it, nothing gets in.

## Deploy

In this order. The database first: the function needs `20261224120000_map_idea_count.sql` (`list_maps` fails without it). `20261224130000_map_limits.sql` is different: apply it only after the web page that handles the limits is live. See what is pending, then apply it. `db push` applies everything pending, so check that nothing else is in the list, such as a Privacy Policy version that isn't meant to go out yet:

```bash
supabase migration list --remote
```

```bash
supabase db push --remote
```

Then the function, so it knows the public address before anyone arrives through it:

```bash
supabase functions deploy mcp --no-verify-jwt
```

Then the gateway, and the live checks:

```bash
npx wrangler@4 deploy -c mindsea-mcp/gateway/wrangler.jsonc
```

```bash
LIVE=1 node --test supabase/functions/access.live.test.mjs
```

Cloudflare makes the DNS record and certificate for the address on the first deploy.

To undo: `npx wrangler@4 rollback -c mindsea-mcp/gateway/wrangler.jsonc`.

## The key

A random value, set as a secret in both places and kept nowhere else. To change it, run this from the repo root (ChatGPT and other apps get errors for the few seconds between the two):

```bash
K=$(openssl rand -hex 32) && printf %s "$K" | npx wrangler@4 secret put MCP_GATEWAY_KEY -c mindsea-mcp/gateway/wrangler.jsonc && printf 'MCP_GATEWAY_KEY=%s\n' "$K" | supabase secrets set --yes --env-file /dev/stdin; unset K
```

On a new setup, set it before deploying the function.

## OpenAI's ownership check

Put the portal's token in `OPENAI_APPS_CHALLENGE` in `wrangler.jsonc`, deploy, then press **Verify Domain**. It is served at `/.well-known/openai-apps-challenge`.

## Logs

- Function: Supabase › Edge Functions › mcp › Logs. One `"event":"mcp"` line per request with the tool, whether it worked, and the time taken.
- Gateway: Cloudflare › Workers › mindsea-mcp › Logs. `rate_limited` and `upstream failed` only.

Neither logs who called, tokens, or anything from a map.

## Alerts

`.github/workflows/mcp-live.yml` runs the live checks L6, L7 and L9 every hour, and GitHub emails the owner when they fail twice in a row. To run it now: `gh workflow run mcp-live.yml`. GitHub pauses scheduled runs after 60 days without activity in the repo.

## Who issues the tokens

Supabase Auth does; this Worker only passes requests on. OpenAI asks for tokens marked for this one address (`aud`), which Supabase's OAuth server doesn't do yet: https://github.com/supabase/auth/pull/2894. This Supabase project serves only Mindsea, and the function checks on every request that the token is genuine, was issued to a connected app and still has its session; the database then limits it to that person's maps. Check `aud` too once Supabase sets it.
