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

// Hosted MCP (mindsea/tests/oauth-connect.md L6–L9): needs `supabase functions deploy mcp --no-verify-jwt`, the gateway and the OAuth server on.
const MCP = "https://mcp.mindsea.issy16.com";
test("L6 the mcp function's own address: 410 naming the public one, with or without a made-up key", { skip }, async () => {
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" });
  for (const extra of [{}, { "x-mindsea-gateway": "1" }, { "x-mindsea-gateway-key": "made-up" }]) {
    const r = await fetch(BASE + "mcp", { method: "POST", headers: { "content-type": "application/json", ...extra }, body });
    assert.equal(r.status, 410);
    assert.ok((await r.json()).error_description.includes(MCP + "/mcp"));
  }
  assert.equal((await fetch(BASE + "mcp/.well-known/oauth-protected-resource")).status, 410);
});

test("L7 mcp metadata names Supabase Auth, and Supabase Auth's OAuth server is on", { skip }, async () => {
  const m = await (await fetch(MCP + "/mcp/.well-known/oauth-protected-resource")).json();
  assert.equal(m.resource, MCP + "/mcp");
  assert.deepEqual(m.authorization_servers, ["https://wrjmzbpbfstrxcveqked.supabase.co/auth/v1"]);
  const as = await fetch("https://wrjmzbpbfstrxcveqked.supabase.co/.well-known/oauth-authorization-server/auth/v1");
  assert.equal(as.status, 200, "OAuth server off: turn it on under Authentication › OAuth Server");
  const j = await as.json();
  assert.ok(j.registration_endpoint, "dynamic client registration off");
  assert.ok((j.code_challenge_methods_supported || []).includes("S256"));
});

test("L8 Supabase Auth refuses made-up app tokens, and made-up or missing codes and refresh tokens", { skip }, async () => {
  const AUTH = "https://wrjmzbpbfstrxcveqked.supabase.co/auth/v1/oauth/";
  const fake = ["eyJhbGciOiJIUzI1NiJ9", Buffer.from(JSON.stringify({ sub: "00000000-0000-0000-0000-000000000000", role: "authenticated", client_id: "x", exp: 4102444800 })).toString("base64url"), "bad"].join(".");
  // the endpoint the MCP checks tokens with: it must answer 400, 401 or 403 here, which the MCP reads as "sign in again"
  const u = await fetch(AUTH + "userinfo", { headers: { apikey: KEY, Authorization: "Bearer " + fake } });
  assert.ok([400, 401, 403].includes(u.status), "userinfo " + u.status);
  for (const form of [{ grant_type: "refresh_token", refresh_token: "made-up" }, { grant_type: "authorization_code", code: "made-up", code_verifier: "x".repeat(43), redirect_uri: "https://example.com/" }]) {
    const r = await fetch(AUTH + "token", { method: "POST", headers: { apikey: KEY, "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: "00000000-0000-0000-0000-000000000000", ...form }) });
    assert.ok(r.status >= 400 && r.status < 500, form.grant_type + " " + r.status);
    assert.equal((await r.json()).access_token, undefined);
  }
});

// The public address (mindsea-mcp/gateway): needs the function above and `wrangler deploy -c mindsea-mcp/gateway/wrangler.jsonc`.
test("L9 mcp.mindsea.issy16.com: asks for a sign-in and names itself in the metadata", { skip }, async () => {
  const r = await fetch(MCP + "/mcp", { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) });
  assert.equal(r.status, 401);
  assert.equal(r.headers.get("www-authenticate"), `Bearer resource_metadata="${MCP}/mcp/.well-known/oauth-protected-resource"`);
  const fake = ["eyJhbGciOiJIUzI1NiJ9", Buffer.from(JSON.stringify({ sub: "00000000-0000-0000-0000-000000000000", role: "authenticated", client_id: "x", exp: 4102444800 })).toString("base64url"), "bad"].join(".");
  const bad = await fetch(MCP + "/mcp", { method: "POST", headers: { authorization: "Bearer " + fake, "content-type": "application/json" }, body: "{}" });
  assert.equal(bad.status, 401, "made-up token");
  for (const p of ["/mcp/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource/mcp"])
    assert.equal((await (await fetch(MCP + p)).json()).resource, MCP + "/mcp", p);
  assert.equal((await fetch(MCP + "/")).status, 404);
});
