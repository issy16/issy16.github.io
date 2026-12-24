// Checking an app's token with Supabase Auth (src/verify.ts), and that every database call carries the caller's token and id.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { verifyAppToken } from '../src/verify.ts';
import { supabaseDb } from '../src/maps.ts';

const jwt = (claims: object) => ['e30', Buffer.from(JSON.stringify(claims)).toString('base64url'), 'sig'].join('.');
const APP = jwt({ sub: 'u1', client_id: 'claude' });
const auth = (status: number, body: unknown, seen: Request[] = []) => ({
  authServer: 'https://ref.supabase.co/auth/v1', apiKey: 'public',
  fetch: (async (i: any, init: any) => { seen.push(new Request(i, init)); return new Response(JSON.stringify(body), { status }); }) as typeof fetch,
});

test('a live app token: the person from Auth, the app from the token; asks the endpoint meant for app tokens', async () => {
  const seen: Request[] = [];
  assert.deepEqual(await verifyAppToken(APP, auth(200, { sub: 'u1' }, seen)), { userId: 'u1', clientId: 'claude' });
  assert.equal(seen[0].url, 'https://ref.supabase.co/auth/v1/oauth/userinfo');
  assert.equal(seen[0].headers.get('Authorization'), `Bearer ${APP}`);
});

test('an ordinary sign-in has no app', async () => {
  assert.deepEqual(await verifyAppToken(jwt({ sub: 'u1' }), auth(200, { sub: 'u1' })), { userId: 'u1', clientId: null });
});

test('refused by Auth (expired, altered): null', async () => {
  for (const [status, code] of [[401, 'no_authorization'], [403, 'bad_jwt'], [400, 'bad_jwt']] as const)
    assert.equal(await verifyAppToken(APP, auth(status, { error_code: code })), null, `${status} ${code}`);
});

test('genuine, but the session is gone: disconnected; an unreadable refusal is just refused', async () => {
  assert.equal(await verifyAppToken(APP, auth(403, { error_code: 'session_not_found' })), 'disconnected');
  assert.equal(await verifyAppToken(APP, { ...auth(403, {}), fetch: async () => new Response('<html>', { status: 403 }) }), null);
});

test('no answer from Auth: throws, so it is never mistaken for a bad token', async () => {
  for (const status of [404, 429, 500, 502, 503]) await assert.rejects(verifyAppToken(APP, auth(status, {})), new RegExp(String(status)));
  await assert.rejects(verifyAppToken(APP, auth(200, {})), /without a user/);
  await assert.rejects(verifyAppToken(APP, { ...auth(200, {}), fetch: async () => { throw new TypeError('network'); } }), /network/);
  const never: typeof fetch = (_u, init) => new Promise((_, no) => init!.signal!.addEventListener('abort', () => no(init!.signal!.reason)));
  const keep = setTimeout(() => {}, 5000);
  await assert.rejects(verifyAppToken(APP, { ...auth(200, {}), fetch: never, timeoutMs: 20 }), /timeout/i);
  clearTimeout(keep);
});

test('every database call sends the caller\'s own token and asks only for their rows', async () => {
  const seen: Request[] = [];
  const sb = createClient('https://ref.supabase.co', 'public', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${APP}` }, fetch: async (i: any, init: any) => { seen.push(new Request(i, init)); return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } }); } },
    realtime: { transport: class {} as any },
  });
  const db = supabaseDb(sb, async () => 'u1');
  const patch = { name: 'n', updated_ms: 6, data: {} };
  await db.list(); await db.get('m1'); assert.equal(await db.updateIf('m1', 5, patch), false, 'no row changed means it lost');
  await db.insert({ id: 'm2', deleted: false, ...patch });
  assert.equal(seen.length, 4);
  for (const r of seen) assert.equal(r.headers.get('Authorization'), `Bearer ${APP}`);
  const q = seen.map(r => new URL(r.url).searchParams);
  for (const p of q.slice(0, 3)) assert.equal(p.get('user_id'), 'eq.u1');
  assert.equal(q[0].get('select'), 'id,name,updated_ms,idea_count', 'listing never asks for the content of maps');
  assert.equal(q[2].get('id'), 'eq.m1'); assert.equal(q[2].get('updated_ms'), 'eq.5'); assert.equal(q[2].get('deleted'), 'eq.false');
  assert.equal((await seen[3].json()).user_id, 'u1');
});
