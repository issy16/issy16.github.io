import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { buildServer } from '../src/server.ts';
import { changeMap, type MapsDb, type Row } from '../src/maps.ts';
import { docFromOutline } from '../src/doc.ts';

/** In-memory stand-in for public.maps with the same rules: deleted rows never change, updateIf checks updated_ms. */
function fakeDb(rows: Row[] = []) {
  const t = new Map(rows.map(r => [r.id, structuredClone(r)]));
  let clash = 0;   // make the next N updateIf calls lose, as if another device wrote first
  const db: MapsDb & { rows: Map<string, Row>; clashNext(n: number): void } = {
    rows: t,
    clashNext(n) { clash = n; },
    async list() { return [...t.values()].filter(r => !r.deleted).map(r => structuredClone(r)); },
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
