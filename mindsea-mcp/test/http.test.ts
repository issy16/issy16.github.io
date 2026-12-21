// The hosted endpoint (src/http.ts) run in Node with a fake Supabase: sign-in challenge, metadata, and real MCP calls over HTTP.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { clientIdOf, handleMcp, type Caller, type HttpOptions } from '../src/http.ts';
import type { MapsDb, Row } from '../src/maps.ts';
import { docFromOutline } from '../src/doc.ts';

const BASE = 'https://ref.supabase.co/functions/v1/mcp';
const jwt = (claims: object) => ['e30', Buffer.from(JSON.stringify(claims)).toString('base64url'), 'sig'].join('.');
const ALICE = jwt({ sub: 'alice', client_id: 'claude' }), BOB = jwt({ sub: 'bob', client_id: 'claude' });

/** Two people's maps; each token sees only its own, like row-level security. */
function setup() {
  const rows: Record<string, Row[]> = {
    alice: [{ id: 'a1', name: 'Trip', deleted: false, updated_ms: 1000, data: { created: 1, map: docFromOutline('Trip', 'Packing\nRoute') } }],
    bob: [{ id: 'b1', name: 'Bob secret', deleted: false, updated_ms: 1000, data: { created: 1, map: docFromOutline('Bob secret', 'x') } }],
  };
  const live = new Set([ALICE, BOB]);   // a revoked or expired token drops out
  const used: string[] = [];
  const dbOf = (u: string): MapsDb => ({
    async list() { return structuredClone(rows[u]); },
    async get(id) { return structuredClone(rows[u].find(r => r.id === id) || null); },
    async insert(row) { rows[u].push(structuredClone(row)); },
    async updateIf(id, expected, patch) {
      const r = rows[u].find(x => x.id === id);
      if (!r || r.deleted || r.updated_ms !== expected) return false;
      Object.assign(r, structuredClone(patch)); return true;
    },
  });
  const opts: HttpOptions = {
    resource: BASE, authServer: 'https://ref.supabase.co/auth/v1',
    async verify(token) { return live.has(token) ? { userId: token === ALICE ? 'alice' : 'bob', clientId: clientIdOf(token) } : null; },
    dbFor(token: string, c: Caller) { used.push(token); return dbOf(c.userId); },
  };
  const fetchVia: typeof fetch = async (input, init) => handleMcp(new Request(input as any, init), opts);
  return { rows, live, used, opts, fetchVia };
}

async function connect(fetchVia: typeof fetch, token: string) {
  const client = new Client({ name: 'test', version: '0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(BASE), { fetch: fetchVia, requestInit: { headers: { Authorization: `Bearer ${token}` } } }));
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const r: any = await client.callTool({ name, arguments: args });
    return { text: r.content.map((c: any) => c.text).join(''), isError: !!r.isError };
  };
  return { client, call };
}

const post = (headers: Record<string, string> = {}) => new Request(BASE, {
  method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...headers },
  body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
});

test('no token: 401 that points to the sign-in metadata', async () => {
  const { opts } = setup();
  const r = await handleMcp(post(), opts);
  assert.equal(r.status, 401);
  assert.equal(r.headers.get('WWW-Authenticate'), `Bearer resource_metadata="${BASE}/.well-known/oauth-protected-resource"`);
  assert.equal(r.headers.get('Access-Control-Expose-Headers')?.includes('www-authenticate'), true);
});

test('expired or revoked token: 401 invalid_token, and no database is touched', async () => {
  const { opts, live, used } = setup();
  live.delete(ALICE);
  const r = await handleMcp(post({ Authorization: `Bearer ${ALICE}` }), opts);
  assert.equal(r.status, 401);
  assert.match(r.headers.get('WWW-Authenticate') || '', /error="invalid_token"/);
  assert.equal(used.length, 0);
});

test('metadata names Supabase Auth as the authorization server', async () => {
  const { opts } = setup();
  const r = await handleMcp(new Request(BASE + '/.well-known/oauth-protected-resource'), opts);
  assert.equal(r.status, 200);
  const m = await r.json();
  assert.equal(m.resource, BASE);
  assert.deepEqual(m.authorization_servers, ['https://ref.supabase.co/auth/v1']);
});

test('CORS preflight is answered without a token', async () => {
  const { opts } = setup();
  const r = await handleMcp(new Request(BASE, { method: 'OPTIONS' }), opts);
  assert.equal(r.status, 204);
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), '*');
});

test('GET stream is not offered (stateless)', async () => {
  const { opts } = setup();
  const r = await handleMcp(new Request(BASE, { headers: { Authorization: `Bearer ${ALICE}` } }), opts);
  assert.equal(r.status, 405);
});

test('a signed-in client lists, reads and changes only its own maps, with its own token', async () => {
  const { fetchVia, rows, used } = setup();
  const { client, call } = await connect(fetchVia, ALICE);
  const tools = (await client.listTools()).tools.map(t => t.name).sort();
  assert.deepEqual(tools, ['add_ideas', 'create_map', 'delete_idea', 'edit_idea', 'get_map', 'list_maps', 'move_idea', 'rename_map']);
  const list = await call('list_maps');
  assert.match(list.text, /Trip/);
  assert.doesNotMatch(list.text, /Bob/);
  const bobs = await call('get_map', { map_id: 'b1' });
  assert.equal(bobs.isError, true);
  const add = await call('add_ideas', { map_id: 'a1', outline: 'Snacks' });
  assert.equal(add.isError, false);
  assert.match(JSON.stringify(rows.alice[0].data), /Snacks/);
  assert.equal(rows.bob[0].updated_ms, 1000);
  assert.ok(used.length > 0 && used.every(t => t === ALICE));
  await client.close();
});

test('clientIdOf reads the OAuth app id, and null for a normal sign-in or junk', () => {
  assert.equal(clientIdOf(ALICE), 'claude');
  assert.equal(clientIdOf(jwt({ sub: 'x' })), null);
  assert.equal(clientIdOf('junk'), null);
});
