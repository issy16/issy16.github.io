// Who may use AI, checked against the live Edge Functions. Cases from mindsea/tests/ai-access.md.
// Run: LIVE=1 node --test supabase/functions/access.live.test.mjs   (skipped without LIVE=1, so `node --test supabase/functions/` stays offline)
// Only requests that must be refused: nothing reaches Anthropic or Voyage, and no try-out is counted.
import { test } from "node:test";
import assert from "node:assert/strict";

const BASE = "https://wrjmzbpbfstrxcveqked.supabase.co/functions/v1/";
const KEY = "sb_publishable_asHonNuHGicSdvhYBITVJw_X2c8lc1X";   // the public key the page uses
const skip = process.env.LIVE !== "1" && "set LIVE=1 to call the live functions";

async function call(fn, body, { auth = KEY, origin = "https://mindsea.issy16.com" } = {}) {
  const headers = { "content-type": "application/json", apikey: KEY, Origin: origin };
  if (auth) headers.Authorization = "Bearer " + auth;
  const r = await fetch(BASE + fn, { method: "POST", headers, body: JSON.stringify(body) });
  let j = null; try { j = await r.json(); } catch {}
  return { status: r.status, error: j && j.error };
}

test("L1 try-out with no code: refused, for Expand and Search", { skip }, async () => {
  for (const op of ["check", "expand", "search"]) {
    const r = await call("tryout", { op, outline: "Trip ◀ SELECTED", query: "x", ideas: ["a"] });
    assert.deepEqual(r, { status: 403, error: "link_off" }, op);
  }
});

test("L2 try-out with a made-up code: refused, for Expand and Search", { skip }, async () => {
  for (const op of ["check", "expand", "search"]) {
    const r = await call("tryout", { op, code: "made-up-code-" + Date.now(), outline: "Trip ◀ SELECTED", query: "x", ideas: ["a"] });
    assert.deepEqual(r, { status: 403, error: "link_off" }, op);
  }
});

test("L3 owner-only ai and search, not signed in: refused", { skip }, async () => {
  for (const fn of ["ai", "search"]) {
    const r = await call(fn, { op: "check" });   // the public key is not a signed-in user
    assert.equal(r.status, 401, fn);
    const none = await call(fn, { op: "check" }, { auth: null });
    assert.ok(none.status === 401, fn + " without a token: " + none.status);
  }
});

test("L4 a made-up sign-in token: refused", { skip }, async () => {
  const fake = ["eyJhbGciOiJIUzI1NiJ9", Buffer.from(JSON.stringify({ sub: "00000000-0000-0000-0000-000000000000", role: "authenticated", exp: 4102444800 })).toString("base64url"), "bad"].join(".");
  for (const fn of ["ai", "search"]) assert.equal((await call(fn, { op: "check" }, { auth: fake })).status, 401, fn);
});

test("L5 account deletion, not signed in or with a made-up sign-in: refused", { skip }, async () => {
  assert.equal((await call("account", { op: "delete" })).status, 401, "public key");
  assert.equal((await call("account", { op: "delete" }, { auth: null })).status, 401, "no token");
});
