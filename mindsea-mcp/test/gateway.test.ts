// The Cloudflare gateway (gateway/worker.ts) in front of the real handler (src/http.ts), with a fake Supabase and fake limits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { gateway, type Env } from '../gateway/worker.ts';
import { handleMcp, MAX_BODY } from '../src/http.ts';
import { GATEWAY_KEY_HEADER, PUBLIC_RESOURCE, refuseDirect } from '../src/address.ts';
import type { MapsDb, Row } from '../src/maps.ts';

const OWN = 'https://ref.supabase.co/functions/v1/mcp', HOST = 'https://mcp.mindsea.issy16.com';
const KEY = 'test-gateway-key';
const TOKEN = ['e30', Buffer.from(JSON.stringify({ sub: 'alice', client_id: 'chatgpt' })).toString('base64url'), 'sig'].join('.');

function setup(limits: { connection?: number; address?: number } = {}) {
  const rows: Row[] = [], sent: Request[] = [], keys: string[] = [];
  const db: MapsDb = {
    async list() { return rows.map(r => ({ id: r.id, name: r.name, updated_ms: r.updated_ms, idea_count: Object.keys((r.data!.map as any).nodes).length })); },
    async get(id) { return structuredClone(rows.find(r => r.id === id) || null); },
    async insert(r) { rows.push(structuredClone(r)); },
    async updateIf(id, exp, patch) { const r = rows.find(x => x.id === id); if (!r || r.updated_ms !== exp) return false; Object.assign(r, structuredClone(patch)); return true; },
  };
  const limiter = (max = Infinity) => { const n = new Map<string, number>(); return { async limit({ key }: { key: string }) { keys.push(key); n.set(key, (n.get(key) || 0) + 1); return { success: n.get(key)! <= max }; } }; };
  const env: Env = { UPSTREAM: OWN, MCP_GATEWAY_KEY: KEY, OPENAI_APPS_CHALLENGE: '', PER_CONNECTION: limiter(limits.connection), PER_ADDRESS: limiter(limits.address) };
  const upstream: typeof fetch = async (i, init) => {
    const req = new Request(i as any, init); sent.push(req);
    return await refuseDirect(req, KEY) ?? handleMcp(req, { resource: PUBLIC_RESOURCE, authServer: 'https://ref.supabase.co/auth/v1',
      verify: async t => t === TOKEN ? { userId: 'alice', clientId: 'chatgpt' } : null, dbFor: () => db });
  };
  const via: typeof fetch = async (i, init) => gateway(new Request(i as any, init), env, upstream);
  return { env, rows, sent, keys, via };
}
const signed = { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
const list = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' });

test('G1 a signed-in client works end to end through the public address', async () => {
  const { via, rows } = setup();
  const client = new Client({ name: 't', version: '0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(PUBLIC_RESOURCE), { fetch: via, requestInit: { headers: { Authorization: `Bearer ${TOKEN}` } } }));
  assert.equal((await client.listTools()).tools.length, 8);
  const r: any = await client.callTool({ name: 'create_map', arguments: { title: 'Trip', outline: 'Packing' } });
  assert.equal(!!r.isError, false);
  assert.equal(rows[0].name, 'Trip');
  await client.close();
});

test('G2 no sign-in: the 401 and the metadata both name the public address, wherever the client looks', async () => {
  const { via } = setup();
  const r = await via(`${HOST}/mcp`, { method: 'POST', body: list, headers: { 'Content-Type': 'application/json' } });
  assert.equal(r.status, 401);
  const at = /resource_metadata="([^"]+)"/.exec(r.headers.get('WWW-Authenticate')!)![1];
  assert.ok(at.startsWith(HOST));
  for (const url of [at, `${HOST}/.well-known/oauth-protected-resource`, `${HOST}/.well-known/oauth-protected-resource/mcp`]) {
    const m = await via(url);
    assert.equal(m.status, 200, url);
    assert.equal((await m.json()).resource, PUBLIC_RESOURCE, url);
  }
});

test('G3 the function’s own address: 410 naming the public one, for a missing or wrong key', async () => {
  for (const headers of [{}, signed, { ...signed, 'x-mindsea-gateway': '1' }, { ...signed, [GATEWAY_KEY_HEADER]: 'wrong' }] as Record<string, string>[]) {
    const r = await refuseDirect(new Request(OWN, { method: 'POST', body: list, headers }), KEY);
    assert.equal(r?.status, 410);
    assert.ok((await r!.json()).error_description.includes(PUBLIC_RESOURCE));
  }
  assert.equal((await refuseDirect(new Request(`${OWN}/.well-known/oauth-protected-resource`), KEY))?.status, 410);
  assert.equal(await refuseDirect(new Request(OWN, { headers: { [GATEWAY_KEY_HEADER]: KEY } }), KEY), null);
});

test('G11 the key missing on either side: nothing gets in, and a client can’t send its own', async t => {
  t.mock.method(console, 'error', () => {});
  for (const headers of [{}, { [GATEWAY_KEY_HEADER]: '' }] as Record<string, string>[])
    for (const unset of [undefined, '']) assert.equal((await refuseDirect(new Request(OWN, { headers }), unset))?.status, 503);
  const { via, env, sent } = setup();
  await via(`${HOST}/mcp`, { method: 'POST', body: list, headers: { ...signed, [GATEWAY_KEY_HEADER]: 'mine' } });
  assert.equal(sent[0].headers.get(GATEWAY_KEY_HEADER), KEY);
  env.MCP_GATEWAY_KEY = undefined;
  assert.equal((await via(`${HOST}/mcp`, { method: 'POST', body: list, headers: signed })).status, 502);
  assert.equal(sent.length, 1);
});

test('G4 OpenAI’s token: exactly the token as plain text; 404 when there is none', async () => {
  const { via, env, sent } = setup();
  const url = `${HOST}/.well-known/openai-apps-challenge`;
  assert.equal((await via(url)).status, 404);
  env.OPENAI_APPS_CHALLENGE = 'abc-123';
  const r = await via(url);
  assert.equal(await r.text(), 'abc-123');
  assert.match(r.headers.get('Content-Type')!, /^text\/plain/);
  assert.equal(sent.length, 0);
});

test('G5 over the limit: 429 with Retry-After, nothing reaches Supabase; another connection is unaffected', async () => {
  const { via, sent, keys } = setup({ connection: 2 });
  const go = (t: string) => via(`${HOST}/mcp`, { method: 'POST', body: list, headers: { ...signed, Authorization: `Bearer ${t}` } });
  await go(TOKEN); await go(TOKEN);
  const r = await go(TOKEN);
  assert.equal(r.status, 429);
  assert.equal(r.headers.get('Retry-After'), '60');
  assert.equal(sent.length, 2);
  assert.notEqual((await go('someone-else')).status, 429);
  assert.ok(keys.every(k => !k.includes(TOKEN)), 'the token is never a key');
});

test('G6 floods without a sign-in are limited by address', async () => {
  const { via } = setup({ address: 1 });
  const go = () => via(`${HOST}/mcp`, { method: 'POST', body: list, headers: { 'CF-Connecting-IP': '203.0.113.1' } });
  assert.equal((await go()).status, 401);
  assert.equal((await go()).status, 429);
});

test('G7 only what the server needs is passed on; other paths are a 404', async () => {
  const { via, sent } = setup();
  await via(`${HOST}/mcp?x=1`, { method: 'POST', body: list, headers: { ...signed, 'X-Forwarded-Host': 'evil', 'X-Custom': 'y', 'User-Agent': 'openai-mcp/1.0.0' } });
  assert.equal(sent[0].url, OWN);
  assert.equal(sent[0].headers.get('User-Agent'), 'openai-mcp/1.0.0');   // http.ts tells ChatGPT apart by it
  assert.equal(sent[0].headers.get('X-Custom'), null);
  assert.equal(sent[0].headers.get('X-Forwarded-Host'), null);
  for (const p of ['/', '/mcp/../auth', '/functions/v1/ai']) assert.equal((await via(HOST + p)).status, 404, p);
  assert.equal(sent.length, 1);
});

test('G8 Supabase unreachable: 502 that says to try again', async () => {
  const { env } = setup();
  const r = await gateway(new Request(`${HOST}/mcp`, { method: 'POST', body: list, headers: signed }), env, async () => { throw new TypeError('boom at 10.0.0.1'); });
  assert.equal(r.status, 502);
  assert.doesNotMatch(await r.text(), /boom/);
});

test('G9 a request over the size limit: 413', async () => {
  const { via } = setup();
  const r = await via(`${HOST}/mcp`, { method: 'POST', body: 'x'.repeat(MAX_BODY + 1), headers: signed });
  assert.equal(r.status, 413);
});

test('G10 the log line has the tool and result, and never the token, person or map text', async t => {
  const { via } = setup();
  const lines: string[] = []; t.mock.method(console, 'log', (l: string) => { lines.push(l); });
  const call = (name: string, args: object) => via(`${HOST}/mcp`, { method: 'POST', headers: signed, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) });
  await call('create_map', { title: 'Secret plan' });
  await call('get_map', { map_id: 'nope' });
  await call('Secret plan', {});
  const [a, b, c] = lines.map(l => JSON.parse(l));
  assert.deepEqual([a.tool, a.toolFailed, a.status], ['create_map', false, 200]);
  assert.deepEqual([b.tool, b.toolFailed], ['get_map', true]);
  assert.equal(c.tool, 'other');
  assert.doesNotMatch(lines.join(), /Secret|alice|e30/);
});
