// The local version's saved sign-in: one private file, shared by every local MCP process (Claude Desktop, Claude Code…).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';

const dir = mkdtempSync(join(tmpdir(), 'mindsea-mcp-')), file = join(dir, 'session.json');
test.after(() => rmSync(dir, { recursive: true, force: true }));

// a stand-in for Supabase Auth: a refresh token gives the next one; the one just before the current one gives the current
// one again (so two refreshes at the same moment both succeed); anything older is refused
let current = 'r0', previous = '', refreshes = 0, refused = 0;
const srv = createServer((req, res) => {
  let body = ''; req.on('data', c => body += c).on('end', () => {
    if (req.url!.startsWith('/rest/')) { res.writeHead(200, { 'content-type': 'application/json' }).end('[]'); return; }
    const sent = JSON.parse(body || '{}').refresh_token;
    if (sent !== current && sent !== previous) { refused++; res.writeHead(400, { 'content-type': 'application/json' }).end(JSON.stringify({ error_code: 'refresh_token_already_used', msg: 'Already Used' })); return; }
    if (sent === current) { previous = current; current = 'r' + ++refreshes; }
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(session(current, 3600)));
  });
});
const token = (exp: number) => ['e30', Buffer.from(JSON.stringify({ sub: 'u1', exp })).toString('base64url'), 'c2ln'].join('.');
function session(refresh: string, seconds: number) {
  const exp = Math.floor(Date.now() / 1000) + seconds;
  return { access_token: token(exp), refresh_token: refresh, token_type: 'bearer', expires_in: seconds, expires_at: exp, user: { id: 'u1', aud: 'authenticated', email: 'x@test.invalid' } };
}
await new Promise<void>(r => srv.listen(0, '127.0.0.1', r));
test.after(() => srv.close());
process.env.MINDSEA_SB_URL = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
process.env.MINDSEA_SESSION_FILE = file;
const { fileStorage, makeClient } = await import('../src/auth.ts');
const { supabaseDb } = await import('../src/maps.ts');

test('the file is private, swapped in whole, and leaves nothing behind', () => {
  const s = fileStorage(file);
  writeFileSync(file, '{}', { mode: 0o644 });
  s.setItem('a', 'x'.repeat(100_000)); s.setItem('b', '2');
  assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.deepEqual(readdirSync(dir), ['session.json']);
  assert.equal(s.getItem('b'), '2');
  s.removeItem('a');
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), { b: '2' });
});

test('a half-written or damaged file means signed out, not a crash', () => {
  writeFileSync(file, '{"a": "x');
  const s = fileStorage(file);
  assert.equal(s.getItem('a'), null);
  s.setItem('a', '1'); assert.equal(s.getItem('a'), '1');
});

test('two processes with one sign-in: refreshing at the same moment, neither is told to sign in again', async () => {
  const saved = () => JSON.parse(fileStorage(file).getItem('sb-127-auth-token') as string).refresh_token;
  const put = (seconds: number) => fileStorage(file).setItem('sb-127-auth-token', JSON.stringify(session(current, seconds)));
  rmSync(file, { force: true }); put(-60);
  const a = makeClient(), b = makeClient();   // each reads the file for itself, as separate processes do
  for (const round of [1, 2, 3]) {
    await Promise.all([supabaseDb(a).list(), supabaseDb(b).list()]);
    assert.equal(refreshes, round, 'one new sign-in, not two competing ones');
    assert.equal(saved(), 'r' + round);
    put(-60);   // time passes: the access token runs out again
  }
  assert.equal(refused, 0);
  await a.auth.stopAutoRefresh(); await b.auth.stopAutoRefresh();
});

test('signed out: the tools say how to sign in', async () => {
  rmSync(file, { force: true });
  await assert.rejects(supabaseDb(makeClient()).list(), /Not signed in to Mindsea/);
});
