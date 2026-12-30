import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { buildServer } from '../src/server.ts';
import { changeMap, dbError, supabaseDb, type MapsDb, type Row } from '../src/maps.ts';
import { docFromOutline, jsonBytes } from '../src/doc.ts';

const listRow = (r: Row) => ({ id: r.id, name: r.name, updated_ms: r.updated_ms, idea_count: Object.keys((r.data!.map as any).nodes).length });

/** In-memory stand-in for public.maps with the same rules: deleted rows never change, updateIf checks updated_ms. */
function fakeDb(rows: Row[] = []) {
  const t = new Map(rows.map(r => [r.id, structuredClone(r)]));
  let clash = 0;   // make the next N updateIf calls lose, as if another device wrote first
  const db: MapsDb & { rows: Map<string, Row>; clashNext(n: number): void } = {
    rows: t,
    clashNext(n) { clash = n; },
    async list() { return [...t.values()].filter(r => !r.deleted).map(listRow); },
    async get(id) { const r = t.get(id); return r ? structuredClone(r) : null; },
    async insert(row) { if (t.has(row.id)) throw new Error('duplicate'); t.set(row.id, structuredClone(row)); },
    async updateIf(id, expected, patch) {
      const r = t.get(id);
      if (clash > 0) { clash--; if (r) r.updated_ms += 1; return false; }
      if (!r || r.deleted || r.updated_ms !== expected) return false;
      Object.assign(r, structuredClone(patch)); return true;
    },
  };
  return db;
}

const row = (id: string, title: string, outline: string, updated = 1000, deleted = false): Row =>
  ({ id, name: title, deleted, updated_ms: updated, data: { created: 1, map: docFromOutline(title, outline) } });

async function connect(db: MapsDb) {
  const server = buildServer(db);
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test', version: '0' });
  await Promise.all([server.connect(a), client.connect(b)]);
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const r: any = await client.callTool({ name, arguments: args });
    return { text: r.content.map((c: any) => c.text).join(''), isError: !!r.isError };
  };
  return { client, call };
}

test('lists the eight tools, delete marked destructive', async () => {
  const { client } = await connect(fakeDb());
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(t => t.name).sort(), ['add_ideas', 'create_map', 'delete_idea', 'edit_idea', 'get_map', 'list_maps', 'move_idea', 'rename_map']);
  assert.equal(tools.find(t => t.name === 'delete_idea')!.annotations?.destructiveHint, true);
  assert.equal(tools.find(t => t.name === 'get_map')!.annotations?.readOnlyHint, true);
});

test('list_maps hides deleted maps, newest first', async () => {
  const db = fakeDb([row('old1', 'Old', 'a', 1000), row('new1', 'New', 'a\nb', 2000), row('gone', 'Gone', '', 3000, true)]);
  const { call } = await connect(db);
  const { text } = await call('list_maps');
  assert.match(text, /^new1 {2}New {2}\(3 ideas/);
  assert.ok(text.indexOf('old1') > text.indexOf('new1'));
  assert.ok(!text.includes('gone'));
});

test('create_map writes a row the app can read: name = center idea, data.map + data.created', async () => {
  const db = fakeDb();
  const { call } = await connect(db);
  const r = await call('create_map', { title: 'Lisbon', outline: 'Food\n  Nata\nPlaces' });
  assert.equal(r.isError, false);
  const [saved] = [...db.rows.values()];
  assert.equal(saved.name, 'Lisbon');
  assert.equal(saved.deleted, false);
  assert.equal(saved.data!.created, saved.updated_ms);
  const map: any = saved.data!.map;
  assert.equal(Object.keys(map.nodes).length, 4);
  assert.match(saved.id, /^[a-z0-9]{8}$/);
});

test('add / edit / move / delete / rename change the stored map and bump updated_ms', async () => {
  const db = fakeDb([row('m1', 'Plan', 'A\nB')]);
  const { call } = await connect(db);
  const map = () => db.rows.get('m1')!.data!.map as any;
  const [a, b] = map().nodes[map().root].kids;

  assert.equal((await call('add_ideas', { map_id: 'm1', parent_id: a, outline: 'A1\n  A2' })).isError, false);
  assert.ok(db.rows.get('m1')!.updated_ms > 1000);
  const a1 = map().nodes[a].kids[0];

  await call('edit_idea', { map_id: 'm1', idea_id: a1, text: 'First', color: 'Kelp' });
  assert.equal(map().nodes[a1].text, 'First');
  assert.equal(map().nodes[a1].color, '#7fe3a4');

  await call('move_idea', { map_id: 'm1', idea_id: a1, new_parent_id: b });
  assert.equal(map().nodes[a1].parent, b);

  const del = await call('delete_idea', { map_id: 'm1', idea_id: a1 });
  assert.match(del.text, /Deleted 2 ideas/);

  await call('rename_map', { map_id: 'm1', name: 'Plan v2' });
  assert.equal(db.rows.get('m1')!.name, 'Plan v2');
  assert.equal(map().nodes[map().root].text, 'Plan v2');
});

test('errors come back as tool errors and write nothing', async () => {
  const db = fakeDb([row('m1', 'Plan', 'A'), row('gone', 'Gone', 'A', 5, true)]);
  const { call } = await connect(db);
  const before = structuredClone(db.rows.get('m1'));
  for (const [name, args] of [
    ['get_map', { map_id: 'nope' }],
    ['add_ideas', { map_id: 'gone', outline: 'x' }],
    ['edit_idea', { map_id: 'm1', idea_id: 'nope', text: 'x' }],
    ['edit_idea', { map_id: 'm1', idea_id: 'nope' }],
    ['delete_idea', { map_id: 'm1', idea_id: (before!.data!.map as any).root }],
  ] as const) {
    const r = await call(name, args);
    assert.equal(r.isError, true, name);
  }
  assert.deepEqual(db.rows.get('m1'), before);
  assert.equal(db.rows.get('gone')!.updated_ms, 5);
});

test('over 200 characters: every tool that takes text refuses and writes nothing', async () => {
  const db = fakeDb([row('m1', 'Plan', 'A')]);
  const { call } = await connect(db);
  const before = structuredClone([...db.rows]), long = 'x'.repeat(201);
  const a = (before[0][1].data!.map as any).nodes[(before[0][1].data!.map as any).root].kids[0];
  for (const [name, args] of [
    ['add_ideas', { map_id: 'm1', outline: `ok\n  ${long}\n    child` }],
    ['create_map', { title: long }],
    ['create_map', { title: 'T', outline: `ok\n${long}` }],
    ['rename_map', { map_id: 'm1', name: long }],
    ['edit_idea', { map_id: 'm1', idea_id: a, text: long }],
    ['edit_idea', { map_id: 'm1', idea_id: a, text: 'fine', color: '#12345' }],
  ] as const) {
    const r = await call(name, args);
    assert.equal(r.isError, true, name);
    assert.deepEqual([...db.rows], before, name);
  }
  assert.match((await call('add_ideas', { map_id: 'm1', outline: `ok\n  ${long}` })).text, /outline line 2 \(201 characters\)/);
});

test('a long title keeps its full text; the map name is its first 80 characters', async () => {
  const db = fakeDb([row('m1', 'Plan', 'A')]);
  const { call } = await connect(db);
  const title = 'Title '.repeat(18) + 'x';   // 109 characters
  await call('rename_map', { map_id: 'm1', name: title });
  await call('create_map', { title });
  for (const r of db.rows.values()) {
    const map: any = r.data!.map;
    assert.equal(map.nodes[map.root].text, title);
    assert.equal(r.name, title.slice(0, 80));
  }
});

test('edit_idea says when it drops transparency from a color', async () => {
  const db = fakeDb([row('m1', 'Plan', 'A')]);
  const { call } = await connect(db);
  const map: any = db.rows.get('m1')!.data!.map, a = map.nodes[map.root].kids[0];
  assert.match((await call('edit_idea', { map_id: 'm1', idea_id: a, color: '#12345678' })).text, /transparency/);
  assert.equal((db.rows.get('m1')!.data!.map as any).nodes[a].color, '#123456');
  assert.equal((await call('edit_idea', { map_id: 'm1', idea_id: a, color: '#abc' })).text, 'Idea updated.');
});

test('a write that loses to another device is redone once on the fresh copy, then gives up', async () => {
  const db = fakeDb([row('m1', 'Plan', 'A')]);
  db.clashNext(1);
  const { result } = await changeMap(db, 'm1', d => d.nodes[d.root].kids.length);
  assert.equal(result, 1);
  assert.equal(db.rows.get('m1')!.updated_ms > 1001, true);

  db.clashNext(2);
  await assert.rejects(changeMap(db, 'm1', () => 0), /changed on another device/);
});

test('updated_ms always moves forward even if this clock is behind', async () => {
  const db = fakeDb([row('m1', 'Plan', 'A', 9_999_999_999_999)]);
  await changeMap(db, 'm1', () => 0, () => 5);
  assert.equal(db.rows.get('m1')!.updated_ms, 10_000_000_000_000);
});

test('every tool states all the hints ChatGPT asks for, and they match what it does', async () => {
  const { client } = await connect(fakeDb());
  const { tools } = await client.listTools();
  const got = Object.fromEntries(tools.map(t => [t.name, [t.annotations?.readOnlyHint, t.annotations?.destructiveHint, t.annotations?.idempotentHint, t.annotations?.openWorldHint]]));
  // [readOnly, destructive, idempotent, openWorld]. A move overwrites the parent, so it is destructive (only purely additive writes are not).
  const reads = [true, false, true, false], adds = [false, false, false, false], replaces = [false, true, true, false];
  assert.deepEqual(got, { list_maps: reads, get_map: reads, create_map: adds, add_ideas: adds, move_idea: replaces, edit_idea: replaces, rename_map: replaces, delete_idea: replaces });
  for (const t of tools) assert.ok(t.title, `${t.name} has a title`);
  // no tool returns structuredContent, so none needs an outputSchema; if one starts to, it must declare it
  for (const t of tools) assert.equal(t.outputSchema, undefined, `${t.name}: add structuredContent and outputSchema together`);
});

test('the tools that add say that a repeat call makes another copy', async () => {
  const { client } = await connect(fakeDb());
  const { tools } = await client.listTools();
  assert.match(tools.find(t => t.name === 'create_map')!.description!, /again creates another map/);
  assert.match(tools.find(t => t.name === 'add_ideas')!.description!, /again adds the ideas again/);
});

test('moving an idea a second time changes nothing more (idempotent)', async () => {
  const db = fakeDb([row('m1', 'T', 'a\nb')]);
  const { call } = await connect(db);
  const doc = () => db.rows.get('m1')!.data!.map as any;
  const a = Object.keys(doc().nodes).find(k => doc().nodes[k].text === 'a')!;
  const once = async () => assert.equal((await call('move_idea', { map_id: 'm1', idea_id: a, new_parent_id: doc().root })).isError, false);
  await once(); const after = structuredClone(doc());
  await once(); assert.deepEqual(doc(), after);
  assert.equal(doc().nodes[a].parent, doc().root);
});

test('oversized input is refused before anything is saved', async () => {
  const db = fakeDb();
  const { call } = await connect(db);
  assert.equal((await call('create_map', { title: 'T', outline: 'a\n'.repeat(60_000) })).isError, true);
  assert.equal(db.rows.size, 0);
});

test('a database error reaches the log, not the AI app', async t => {
  const log = t.mock.method(console, 'error', () => {});
  const sb = (error: object) => { const q: any = { select: () => q, eq: () => q, then: (ok: any) => ok({ data: null, error }) }; return { from: () => q } as any; };
  for (const [code, want] of [['42501', /accept the Terms/], ['XX000', /Try again shortly/]] as const) {
    const { call } = await connect(supabaseDb(sb({ code, message: 'relation "private_thing" broke' }), async () => 'u'));
    const r = await call('list_maps');
    assert.equal(r.isError, true);
    assert.match(r.text, want);
    assert.doesNotMatch(r.text, /private_thing/);
  }
  assert.equal(log.mock.callCount(), 2);
});

const long = (n: number) => Array.from({ length: n }, (_, i) => `${i} ` + '海'.repeat(190)).join('\n');   // about 700 bytes each

test('a map holds 100 KB: a bigger outline is refused and nothing is saved', async () => {
  const db = fakeDb(), { call } = await connect(db);
  const r = await call('create_map', { title: 'T', outline: long(160) });
  assert.equal(r.isError, true); assert.match(r.text, /100 KB/); assert.equal(db.rows.size, 0);
  assert.equal((await call('create_map', { title: 'T', outline: long(120) })).isError, false);
  const [id] = [...db.rows.keys()], before = structuredClone(db.rows.get(id));
  assert.equal((await call('add_ideas', { map_id: id, outline: long(40) })).isError, true);
  assert.deepEqual(db.rows.get(id), before);
});

test('a map already over 100 KB can be cut down, not grown', async () => {
  const { call } = await connect(fakeDb([row('m', 'Big', long(200))]));
  assert.equal((await call('rename_map', { map_id: 'm', name: 'Bi' })).isError, false);
  assert.equal((await call('add_ideas', { map_id: 'm', outline: 'x' })).isError, true);
  const id = /- 5 \S+  \[(\w+)/.exec((await call('get_map', { map_id: 'm' })).text)![1];
  assert.equal((await call('delete_idea', { map_id: 'm', idea_id: id })).isError, false);
});

test('size is counted the way the database writes JSON', () => {
  assert.equal(jsonBytes({ a: 1, b: [1, 2, { c: '海"' }], d: {}, e: [] }), Buffer.byteLength('{"a": 1, "b": [1, 2, {"c": "海\\""}], "d": {}, "e": []}'));
});

test('30 maps reached: the AI app is told what the user can do', async () => {
  const db = fakeDb(); db.insert = async () => { throw dbError({ code: 'MS002', message: 'x' }); };
  const r = await (await connect(db)).call('create_map', { title: 'T' });
  assert.equal(r.isError, true);
  assert.match(r.text, /30 maps.*delete one/);
});
