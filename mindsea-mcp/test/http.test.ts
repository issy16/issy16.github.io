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
    async list() { return rows[u].map(r => ({ id: r.id, name: r.name, updated_ms: r.updated_ms, idea_count: Object.keys((r.data!.map as any).nodes).length })); },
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

test('an ordinary Mindsea sign-in is not a connected app: 401, and no database is touched', async () => {
  const { opts, live, used } = setup();
  const own = jwt({ sub: 'bob' }); live.add(own);
  const r = await handleMcp(post({ Authorization: `Bearer ${own}` }), opts);
  assert.equal(r.status, 401);
  assert.equal(used.length, 0);
});

test('Supabase Auth down: 503, never a 401 that would make the client sign in again', async () => {
  const { opts, used } = setup();
  opts.verify = async () => { throw new Error('Supabase Auth answered 502'); };
  const r = await handleMcp(post({ Authorization: `Bearer ${ALICE}` }), opts);
  assert.equal(r.status, 503);
  assert.equal(r.headers.get('WWW-Authenticate'), null);
  assert.ok(r.headers.get('Retry-After'));
  assert.equal(used.length, 0);
});

test('disconnected in the middle of a conversation: the next call fails, the other person is unaffected', async () => {
  const { fetchVia, live, rows } = setup();
  const a = await connect(fetchVia, ALICE), b = await connect(fetchVia, BOB);
  assert.equal((await a.call('list_maps')).isError, false);
  live.delete(ALICE);
  await assert.rejects(a.call('add_ideas', { map_id: 'a1', outline: 'late' }));
  assert.equal(rows.alice[0].updated_ms, 1000);
  assert.match((await b.call('list_maps')).text, /Bob secret/);
  await b.client.close();
});

test("one person's app cannot read, change, move in or delete from another person's map", async () => {
  const { fetchVia, rows } = setup();
  const { client, call } = await connect(fetchVia, ALICE);
  const before = structuredClone(rows.bob), map: any = before[0].data!.map, root = map.root, kid = map.nodes[root].kids[0];
  for (const [name, args] of [
    ['get_map', {}], ['add_ideas', { outline: 'x' }], ['rename_map', { name: 'x' }], ['edit_idea', { idea_id: root, text: 'x' }],
    ['move_idea', { idea_id: kid, new_parent_id: root }], ['delete_idea', { idea_id: kid }],
  ] as const) {
    const r = await call(name, { map_id: 'b1', ...args });
    assert.equal(r.isError, true, name);
    assert.doesNotMatch(r.text, /secret/i, name);
  }
  assert.deepEqual(rows.bob, before);
  await client.close();
});

const GPT = 'openai-mcp/1.0.0 (Codex)';
const rpc = (method: string, params: object, headers: Record<string, string>, id: number | undefined = 7) => new Request(BASE, {
  method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${ALICE}`, ...headers },
  body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
});

test('disconnected, ChatGPT: it gets as far as the tool call, which asks to connect again; no database is touched', async () => {
  const { opts, used } = setup();
  opts.verify = async () => 'disconnected';
  const via: typeof fetch = async (i, init) => { const r = new Request(i as any, init); r.headers.set('User-Agent', GPT); return handleMcp(r, opts); };
  const client = new Client({ name: 'gpt', version: '0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(BASE), { fetch: via, requestInit: { headers: { Authorization: `Bearer ${ALICE}` } } }));
  const { tools } = await client.listTools();
  assert.ok(tools.length >= 8);
  for (const t of tools) assert.deepEqual(t._meta?.securitySchemes, [{ type: 'oauth2', scopes: ['email'] }], t.name);
  for (const t of tools) {
    const r: any = await client.callTool({ name: t.name, arguments: { map_id: 'a1' } });
    assert.equal(r.isError, true);
    const [h] = r._meta['mcp/www_authenticate'];
    assert.match(h, /^Bearer resource_metadata="https:[^"]+\/oauth-protected-resource", error="invalid_token", error_description="[^"]+"$/);
    assert.doesNotMatch(JSON.stringify(r), /Trip|Packing/);
  }
  assert.equal(used.length, 0);
  await client.close();
});

test('disconnected, every other client: still a 401', async () => {
  const { opts, used } = setup();
  opts.verify = async () => 'disconnected';
  for (const ua of ['claude-code/2.1.355', 'codex-mcp-client/0.171.0', 'x openai-mcp/1.0.0', '']) {
    const r = await handleMcp(rpc('tools/call', { name: 'list_maps', arguments: {} }, { 'User-Agent': ua }), opts);
    assert.equal(r.status, 401, ua);
    assert.match(r.headers.get('WWW-Authenticate') || '', /invalid_token/);
  }
  assert.equal(used.length, 0);
});

test('ChatGPT with an expired or missing token, a batch, or a broken body: still a 401', async () => {
  const { opts, used } = setup();
  opts.verify = async () => null;   // expired: ChatGPT refreshes it on a 401
  assert.equal((await handleMcp(rpc('tools/call', { name: 'list_maps' }, { 'User-Agent': GPT }), opts)).status, 401);
  assert.equal((await handleMcp(post({ 'User-Agent': GPT }), opts)).status, 401);
  opts.verify = async () => 'disconnected';
  for (const body of ['[{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"list_maps"}}]', '{'])
    assert.equal((await handleMcp(new Request(BASE, { method: 'POST', body, headers: { Authorization: `Bearer ${ALICE}`, 'User-Agent': GPT, 'Content-Type': 'application/json' } }), opts)).status, 401);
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
