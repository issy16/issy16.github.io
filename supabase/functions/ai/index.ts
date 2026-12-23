// Mindsea AI proxy: only accounts in OWNER_IDS may call Claude.
// Secrets (supabase secrets set --env-file supabase/.env): ANTHROPIC_API_KEY, OWNER_IDS.
// Deploy: supabase functions deploy ai --no-verify-jwt
//   (the gateway JWT check is off because this code checks the token itself with
//    supabase.auth.getUser, which also works with Supabase's newer signing keys
//    and lets the CORS preflight through)
import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";
import { viaOAuthApp } from "../_shared/oauth.ts";

const OWNERS = (Deno.env.get("OWNER_IDS") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const ORIGINS = ["https://mindsea.issy16.com", "https://issy16.github.io", "http://localhost:8000", "http://127.0.0.1:8000"];
const MODEL = "claude-haiku-5-5";   // cheapest; no server-side refusal fallback on Haiku
const MAX_TOKENS = 8000;          // hard cap per call, whatever the page asks for
const MAX_BODY = 200_000;         // bytes
const EFFORTS = ["low", "medium", "high"];

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_ANON_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);
const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });

function cors(req: Request): Record<string, string> {
  const o = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

Deno.serve(async (req) => {
  const h = cors(req);
  const reply = (status: number, body: unknown) => Response.json(body, { status, headers: h });
  if (req.method === "OPTIONS") return new Response(null, { headers: h });
  if (req.method !== "POST") return reply(405, { error: "method" });

  // 1. Who is calling? Taken only from the signed token, never from the body.
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return reply(401, { error: "sign_in" });
  const { data, error } = await supabase.auth.getUser(token);   // Auth server checks signature + expiry
  const user = data?.user;
  if (error || !user) return reply(401, { error: "bad_token" });
  if (viaOAuthApp(token)) return reply(403, { error: "not_for_apps" });

  // 2. Owner only. Everyone else stops here, before any Anthropic call.
  if (!OWNERS.includes(user.id)) return reply(403, { error: "not_owner" });

  // 3. Owner request.
  const raw = await req.text();
  if (raw.length > MAX_BODY) return reply(413, { error: "too_big" });
  let body: { op?: string; system?: string; messages?: unknown; tools?: unknown; effort?: string };
  try { body = JSON.parse(raw || "{}"); } catch { return reply(400, { error: "bad_json" }); }

  if (body.op === "check") return reply(200, { owner: true });
  if (body.op !== "chat" || !Array.isArray(body.messages)) return reply(400, { error: "bad_op" });

  try {
    // Model and max_tokens are fixed here; the page only sends system, messages, tools and effort.
    const effort = EFFORTS.includes(body.effort ?? "") ? body.effort : undefined;
    const msg = await anthropic.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      ...(effort ? { output_config: { effort } } : {}),
      ...(typeof body.system === "string" ? { system: body.system } : {}),
      ...(Array.isArray(body.tools) ? { tools: body.tools } : {}),
      messages: body.messages,
    } as Anthropic.Messages.MessageCreateParamsNonStreaming);
    return reply(200, msg);
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return reply(429, { error: "rate_limited" });
    if (e instanceof Anthropic.BadRequestError) return reply(400, { error: "claude_bad_request", detail: e.message });
    if (e instanceof Anthropic.APIError) return reply(502, { error: "claude_error", status: e.status });
    return reply(500, { error: "server" });
  }
});
