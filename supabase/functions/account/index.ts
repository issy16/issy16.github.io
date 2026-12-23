// Mindsea account: lets a signed-in person delete their own account.
// Deleting the auth user removes everything tied to it by the database's cascades: maps (and with them the search
// index), Terms and Privacy records, sign-in sessions. Nothing else is kept by this function.
// Secrets: none beyond Supabase's own (SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY).
// Deploy: supabase functions deploy account --no-verify-jwt   (this code checks the token itself, like `ai`)
import { createClient } from "npm:@supabase/supabase-js@2";
import { viaOAuthApp } from "../_shared/oauth.ts";

const ORIGINS = ["https://mindsea.issy16.com", "https://issy16.github.io", "http://localhost:8000", "http://127.0.0.1:8000"];
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const auth = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, opts);
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, opts);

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

  // Who is calling? Only from the signed token: an account can only ever delete itself.
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return reply(401, { error: "sign_in" });
  const { data, error } = await auth.auth.getUser(token);
  const user = data?.user;
  if (error || !user) return reply(401, { error: "bad_token" });
  if (viaOAuthApp(token)) return reply(403, { error: "not_for_apps" });   // a connected AI app may never delete the account

  let body: { op?: string };
  try { body = JSON.parse((await req.text()) || "{}") ?? {}; } catch { return reply(400, { error: "bad_json" }); }
  if (body.op !== "delete") return reply(400, { error: "bad_op" });

  const { error: e2 } = await admin.auth.admin.deleteUser(user.id);   // a hard delete: the cascades remove the rest
  if (e2) { console.error("account delete", e2.status, e2.message); return reply(500, { error: "server" }); }
  return reply(200, { deleted: true });
});
