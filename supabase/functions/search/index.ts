// Mindsea search: turns ideas and questions into vectors with Voyage, and finds the closest ideas.
// Only accounts in OWNER_IDS may use it: their ideas are sent to Voyage, on the site owner's key.
// Secrets: VOYAGE_API_KEY (created in MongoDB Atlas), OWNER_IDS.
// Deploy: supabase functions deploy search --no-verify-jwt   (this code checks the token itself, like `ai`)
import { createClient } from "npm:@supabase/supabase-js@2";
import { viaOAuthApp } from "../_shared/oauth.ts";
import { batches, hashOf, ideaTexts } from "./ideas.mjs";

const OWNERS = (Deno.env.get("OWNER_IDS") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const ORIGINS = ["https://mindsea.issy16.com", "https://issy16.github.io", "http://localhost:8000", "http://127.0.0.1:8000"];
const URL_ = Deno.env.get("SUPABASE_URL")!, ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const VOYAGE = "https://ai.mongodb.com/v1/embeddings";   // keys made in Atlas only work here, not at api.voyageai.com
const MODEL = "voyage-4", DIMS = 1024;                   // DIMS matches the vector(1024) column
const MAX_BODY = 10_000, MAX_QUERY = 500, TOP = 10;
const MAPS_PER_CALL = 3, TIME_BUDGET = 40_000;           // the page calls again while maps remain

const auth = createClient(URL_, ANON, { auth: { persistSession: false, autoRefreshToken: false } });

class VoyageError extends Error { constructor(public status: number) { super("voyage " + status); } }

async function embed(input: string[], input_type: "document" | "query"): Promise<number[][]> {
  const res = await fetch(VOYAGE, {
    method: "POST",
    headers: { "Authorization": `Bearer ${Deno.env.get("VOYAGE_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: MODEL, input, input_type, output_dimension: DIMS }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) { console.error("voyage", res.status, (await res.text()).slice(0, 300)); throw new VoyageError(res.status); }
  const { data } = await res.json() as { data: { index: number; embedding: number[] }[] };
  const out: number[][] = []; for (const d of data) out[d.index] = d.embedding;
  if (out.length !== input.length || out.some((v) => v?.length !== DIMS)) throw new Error("voyage: unexpected reply");
  return out;
}

function cors(req: Request): Record<string, string> {
  const o = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

// deno-lint-ignore no-explicit-any
type Db = any;

/** Embeds what changed in one map. False: the map changed or was deleted meanwhile, so nothing more was saved. */
async function indexMap(db: Db, m: { id: string; updated_ms: number; map: unknown }, count: (n: number) => void): Promise<boolean> {
  const have = new Map<string, string>();
  for (let from = 0; ; from += 1000) {   // the API returns at most 1000 rows at a time
    const { data, error } = await db.from("idea_embeddings").select("idea_id,content_hash").eq("map_id", m.id).order("idea_id").range(from, from + 999);
    if (error) throw error;
    for (const r of data) have.set(r.idea_id, r.content_hash);
    if (data.length < 1000) break;
  }
  const all = await Promise.all(ideaTexts(m.map).map(async (i) => ({ ...i, hash: await hashOf(MODEL, i.content) })));
  const save = async (rows: unknown[], keep: string[] | null) => {
    const { data, error } = await db.rpc("save_idea_embeddings", { p_map: m.id, p_updated_ms: m.updated_ms, p_model: MODEL, p_rows: rows, p_keep: keep });
    if (error) throw error;
    return data === true;
  };
  for (const batch of batches(all.filter((i) => have.get(i.id) !== i.hash))) {
    const vecs = await embed(batch.map((i) => i.content), "document");
    count(batch.length);
    if (!await save(batch.map((i, k) => ({ idea_id: i.id, content: i.content, content_hash: i.hash, embedding: vecs[k] })), null)) return false;
  }
  return await save([], all.map((i) => i.id));   // drop ideas that are gone, mark this version done
}

Deno.serve(async (req) => {
  const h = cors(req);
  const reply = (status: number, body: unknown) => Response.json(body, { status, headers: h });
  if (req.method === "OPTIONS") return new Response(null, { headers: h });
  if (req.method !== "POST") return reply(405, { error: "method" });

  // Who is calling? Taken only from the signed token. Everyone but the owner stops here, before any Voyage call.
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return reply(401, { error: "sign_in" });
  const { data: who, error: bad } = await auth.auth.getUser(token);
  if (bad || !who?.user) return reply(401, { error: "bad_token" });
  if (viaOAuthApp(token)) return reply(403, { error: "not_for_apps" });
  if (!OWNERS.includes(who.user.id)) return reply(403, { error: "not_owner" });

  const raw = await req.text();
  if (raw.length > MAX_BODY) return reply(413, { error: "too_big" });
  let body: { op?: string; query?: unknown };
  try { body = JSON.parse(raw || "{}") ?? {}; } catch { return reply(400, { error: "bad_json" }); }

  // The caller's own token, so the database's row rules apply: only their maps can be read or written.
  const db: Db = createClient(URL_, ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  try {
    if (body.op === "search") {
      const query = typeof body.query === "string" ? body.query.replace(/\s+/g, " ").trim() : "";
      if (!query || query.length > MAX_QUERY) return reply(400, { error: "bad_query" });
      const [vec] = await embed([query], "query");
      const { data, error } = await db.rpc("match_ideas", { p_query: JSON.stringify(vec), p_limit: TOP });
      if (error) throw error;
      return reply(200, { results: data });
    }
    if (body.op === "index") {
      const stale = async (limit: number) => {
        const { data, error } = await db.rpc("stale_maps", { p_model: MODEL, p_limit: limit });
        if (error) throw error;
        return data as { id: string; updated_ms: number; map: unknown; total: number }[];
      };
      const start = Date.now(); let embedded = 0, done = 0, busy = false;
      for (const m of await stale(MAPS_PER_CALL)) {
        if (done && Date.now() - start > TIME_BUDGET) break;
        try { await indexMap(db, m, (n) => { embedded += n; }); done++; }
        catch (e) { if (e instanceof VoyageError && e.status === 429) { busy = true; break; } throw e; }   // saved batches are kept
      }
      return reply(200, { embedded, busy, remaining: Number((await stale(1))[0]?.total ?? 0) });
    }
    return reply(400, { error: "bad_op" });
  } catch (e) {
    if (e instanceof VoyageError) return reply(e.status === 429 ? 429 : 502, { error: e.status === 429 ? "rate_limited" : "voyage_error", status: e.status });
    console.error("search", e);
    return reply(500, { error: "server" });
  }
});
