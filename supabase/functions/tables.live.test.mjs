// Row rules on the live database, seen from outside with the page's public key. Cases from mindsea/tests/maps-schema.md.
// Run: LIVE=1 node --test supabase/functions/tables.live.test.mjs   (skipped without LIVE=1, so `node --test supabase/functions/` stays offline)
// Reads only, except T3, which tries a write that must be refused.
import { test } from "node:test";
import assert from "node:assert/strict";

const REST = "https://wrjmzbpbfstrxcveqked.supabase.co/rest/v1/";
const KEY = "sb_publishable_asHonNuHGicSdvhYBITVJw_X2c8lc1X";   // the public key the page uses
const skip = process.env.LIVE !== "1" && "set LIVE=1 to call the live database";
const H = { apikey: KEY, Authorization: "Bearer " + KEY, "content-type": "application/json" };

async function read(table) {
  const r = await fetch(REST + table + "?select=*&limit=5", { headers: H });
  let j = null; try { j = await r.json(); } catch {}
  return { status: r.status, rows: Array.isArray(j) ? j.length : null };
}

test("T1 not signed in: maps reads no rows", { skip }, async () => {
  assert.deepEqual(await read("maps"), { status: 200, rows: 0 });
});

test("T2 not signed in: the other tables read nothing", { skip }, async () => {
  for (const t of ["policy_acceptances", "idea_embeddings", "map_index", "tryout_links", "tryout_usage"]) {
    const r = await read(t);
    assert.ok(r.rows === 0 || r.status === 401 || r.status === 403 || r.status === 404, `${t}: ${JSON.stringify(r)}`);
  }
});

test("T3 not signed in: a map can't be written", { skip }, async () => {
  const r = await fetch(REST + "maps", { method: "POST", headers: H, body: JSON.stringify({ id: "zz-live-test", user_id: "00000000-0000-0000-0000-000000000000", name: "x", data: {} }) });
  assert.ok(r.status === 401 || r.status === 403, "status " + r.status);
});
