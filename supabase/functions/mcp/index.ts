// Mindsea MCP, hosted: lets someone connect Claude (or another MCP client) to their own Mindsea maps.
// The tools and the HTTP handling live in mindsea-mcp/src (shared with the local version); this only wires in Supabase.
// Sign-in is Supabase Auth's OAuth 2.1 server: the client gets a token for one person, after they allow it on
// mindsea/oauth/consent/. Every database call here uses that token, so the database rules decide what it can touch.
// Secrets: MCP_GATEWAY_KEY, the same value as in the Cloudflare gateway (mindsea-mcp/gateway/README.md): without it every
// request is refused. The rest are Supabase's own (SUPABASE_URL, SUPABASE_ANON_KEY).
// Deploy: supabase functions deploy mcp --no-verify-jwt   (this code checks the token itself and answers 401 the way MCP clients expect)
import { createClient } from "@supabase/supabase-js";
import { handleMcp } from "../../../mindsea-mcp/src/http.ts";
import { PUBLIC_RESOURCE, refuseDirect } from "../../../mindsea-mcp/src/address.ts";
import { supabaseDb } from "../../../mindsea-mcp/src/maps.ts";
import { verifyAppToken } from "../../../mindsea-mcp/src/verify.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!, ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const noSession = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

Deno.serve(async (req) => await refuseDirect(req, Deno.env.get("MCP_GATEWAY_KEY")) ?? handleMcp(req, {
  resource: PUBLIC_RESOURCE,
  authServer: `${URL_}/auth/v1`,
  verify: (token) => verifyAppToken(token, { authServer: `${URL_}/auth/v1`, apiKey: ANON }),
  dbFor(token, caller) {
    const sb = createClient(URL_, ANON, { auth: noSession, global: { headers: { Authorization: `Bearer ${token}` } } });
    return supabaseDb(sb, async () => caller.userId);
  },
}));
