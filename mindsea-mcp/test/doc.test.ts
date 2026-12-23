import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { addOutline, cleanColor, cleanDoc, deleteIdea, docFromOutline, editIdea, IDEA_MAX, moveIdea, outlineWithIds, plain, subtree } from '../src/doc.ts';

const kidsText = (d: any, id: string) => d.nodes[id].kids.map((k: string) => d.nodes[k].text);

test('outline builds the tree like the app (bullets, tabs, numbers, headings)', () => {
  const d = docFromOutline('Trip', '- Food\n\t* Pastel de nata\n\tBacalhau\n1. Places\n    Alfama');
  assert.deepEqual(kidsText(d, d.root), ['Food', 'Places']);
  const food = d.nodes[d.root].kids[0];
  assert.deepEqual(kidsText(d, food), ['Pastel de nata', 'Bacalhau']);
});

test('top-level ideas get alternating sides and a color, like fixTop', () => {
  const d = docFromOutline('C', 'a\nb\nc');
  const tops = d.nodes[d.root].kids.map(k => d.nodes[k]);
  assert.deepEqual(tops.map(n => n.side), [1, -1, 1]);
  assert.ok(tops.every(n => /^#/.test(n.color!)));
  assert.equal(new Set(tops.map(n => n.color)).size, 3);
  assert.ok(tops[0].x > 0 && tops[1].x < 0, 'placed on their side');
});

test('ideas over the limit are refused everywhere, never cut; the error names every long line', () => {
  const max = 'x'.repeat(IDEA_MAX), long = max + 'x', emoji = '🐙'.repeat(IDEA_MAX);
  const d = docFromOutline('C', `${max}\n${emoji}`);
  const [k, e] = d.nodes[d.root].kids;
  assert.equal(d.nodes[k].text, max);
  assert.equal(d.nodes[e].text, emoji, 'an emoji counts as one character');
  const before = structuredClone(d);
  assert.throws(() => addOutline(d, k, `ok\n\n  - ${long}\n    child\n${emoji}🐙`), (err: Error) => {
    assert.match(err.message, /Nothing was saved/);
    assert.match(err.message, /outline line 3 \(201 characters\)/);
    assert.match(err.message, /outline line 5 \(201 characters\)/);
    assert.doesNotMatch(err.message, /line 1 |line 4 /);
    return true;
  });
  assert.throws(() => docFromOutline(long, `a\n${long}`), /title \(201 characters\)[\s\S]*outline line 2 \(201 characters\)/);
  assert.throws(() => editIdea(d, k, { text: long }), /up to 200/);
  assert.throws(() => editIdea(d, k, { text: '  ' }), /empty/);
  assert.deepEqual(d, before, 'a refused change leaves the map as it was');
});

test('addOutline nests relative to its own least indent', () => {
  const d = docFromOutline('C', 'A');
  const a = d.nodes[d.root].kids[0];
  const added = addOutline(d, a, '    one\n      two\n    three');
  assert.equal(added.length, 3);
  assert.deepEqual(kidsText(d, a), ['one', 'three']);
  assert.deepEqual(kidsText(d, added[0]), ['two']);
});

test('move refuses cycles and keeps the branch together', () => {
  const d = docFromOutline('C', 'A\n  A1\n    A2\nB');
  const [a, b] = d.nodes[d.root].kids; const a1 = d.nodes[a].kids[0]; const a2 = d.nodes[a1].kids[0];
  assert.throws(() => moveIdea(d, a, a2), /under itself/);
  assert.throws(() => moveIdea(d, d.root, a), /center/);
  moveIdea(d, a1, b);
  assert.deepEqual(kidsText(d, b), ['A1']);
  assert.deepEqual(d.nodes[a].kids, []);
  assert.equal(d.nodes[a1].parent, b);
  assert.equal(d.nodes[a1].side, undefined);
});

test('a moved branch grows outward on its new side, keeping its heights and spacing', () => {
  const make = () => {
    const d = docFromOutline('C', 'Right\n  R1\n    R2\n      R3\n    R2b\nLeft\n  L1\n    L2\nRight too');
    const id = (t: string) => Object.values(d.nodes).find(n => n.text === t)!.id;
    const shape = (t: string) => subtree(d, id(t)).map(k => [d.nodes[k].text, Math.abs(d.nodes[k].x - d.nodes[id(t)].x), d.nodes[k].y - d.nodes[id(t)].y]);
    const outward = (t: string, side: number) => subtree(d, id(t)).slice(1).every(k => (d.nodes[k].x - d.nodes[d.nodes[k].parent!].x) * side > 0);
    return { d, id, shape, outward };
  };
  for (const [what, to, side] of [['R1', 'Left', -1], ['L1', 'Right', 1], ['R1', 'Right too', 1], ['Right', 'Left', -1], ['Left', 'Right', 1]] as const) {
    const { d, id, shape, outward } = make(), before = shape(what);
    moveIdea(d, id(what), id(to));
    assert.ok((d.nodes[id(what)].x - d.nodes[id(to)].x) * side > 0, `${what} sits outward of ${to}`);
    assert.ok(outward(what, side), `${what} under ${to}: every idea is outward of its parent`);
    assert.deepEqual(shape(what), before, `${what} under ${to}: same shape`);
  }
  for (const what of ['R1', 'L1']) {   // to the center
    const { d, id, shape, outward } = make(), before = shape(what);
    moveIdea(d, id(what), d.root);
    assert.ok(outward(what, d.nodes[id(what)].side!), `${what} to the center`);
    assert.deepEqual(shape(what), before);
  }
});

test('a free idea with branches on both sides all grows outward once it joins the tree', () => {
  const d = cleanDoc({ root: 'r', nodes: {
    r: { text: 'C', kids: ['l'] }, l: { text: 'L', kids: [], x: -260, side: -1 },
    f: { text: 'Free', parent: null, kids: ['f1', 'f2'], x: 900, y: 500 },
    f1: { text: 'F1', kids: ['f3'], x: 1100, y: 500, side: 1 }, f3: { text: 'F3', kids: [], x: 1300, y: 500 }, f2: { text: 'F2', kids: [], x: 700, y: 540, side: -1 },
  } })!;
  moveIdea(d, 'f', 'l');
  const x = (k: string) => d.nodes[k].x;
  assert.ok(x('f') < x('l') && x('f1') < x('f') && x('f3') < x('f1') && x('f2') < x('f'));
  assert.equal(x('f') - x('f2'), 200);
  assert.equal(d.nodes.f1.side, undefined, 'only ideas next to the center keep a side');
});

test('delete removes the subtree and its links; center stays', () => {
  const d = docFromOutline('C', 'A\n  A1\nB');
  const [a, b] = d.nodes[d.root].kids; const a1 = d.nodes[a].kids[0];
  d.links.push({ id: 'l1', a: a1, b, label: '', dir: 'both' });
  assert.equal(deleteIdea(d, a), 2);
  assert.equal(d.links.length, 0);
  assert.deepEqual(subtree(d, d.root).length, 2);
  assert.throws(() => deleteIdea(d, d.root), /center/);
});

test('colors by name or hex; unknown refused', () => {
  const d = docFromOutline('C', 'A'); const a = d.nodes[d.root].kids[0];
  editIdea(d, a, { color: 'Jelly' }); assert.equal(d.nodes[a].color, '#ab8dff');
  editIdea(d, a, { color: '#123456' }); assert.equal(d.nodes[a].color, '#123456');
  editIdea(d, a, { color: null }); assert.equal(d.nodes[a].color, undefined);
  assert.throws(() => editIdea(d, a, { color: 'mauve' }), /Unknown color/);
});

test('hex colors: only CSS lengths, saved as #rrggbb', () => {
  const d = docFromOutline('C', 'A'); const a = d.nodes[d.root].kids[0];
  const cases: [string, string | null][] = [
    ['#1', null], ['#12', null], ['#1a3', '#11aa33'], ['#1A3F', '#11aa33'], ['#12345', null], ['#12AB56', '#12ab56'], ['#1234567', null], ['#12ab5678', '#12ab56'], ['#123456789', null],
    ['123456', null], ['#12345g', null], ['#123456\n', null], ['', null],
  ];
  for (const [given, want] of cases) {
    editIdea(d, a, { color: 'Pink' });
    if (want) editIdea(d, a, { color: given }); else assert.throws(() => editIdea(d, a, { color: given }), /Unknown color/, JSON.stringify(given));
    assert.equal(d.nodes[a].color, want || '#ff5c97', given);
    assert.equal(cleanDoc({ root: 'x', nodes: { x: { text: 'x', color: given } } })!.nodes.x.color, want ?? undefined, 'stored ' + given);
  }
});

test('a map name is the first 80 whole characters', () => {
  assert.equal(plain('a'.repeat(80)), 'a'.repeat(80));
  assert.equal(plain('a'.repeat(109)), 'a'.repeat(80));
  assert.equal(plain('a'.repeat(79) + '🐙b'), 'a'.repeat(79) + '🐙', 'an emoji at the cut stays whole');
  assert.equal(plain('  a \n b '), 'a b');
});

test('names and colors match the app: its own plain and cleanColor give the same answers', () => {
  const html = readFileSync(new URL('../../../mindsea/index.html', import.meta.url), 'utf8');
  const fromApp = (name: string) => { const m = new RegExp(`const ${name} = (.*)`).exec(html); assert.ok(m, `${name} in index.html`); return runInNewContext('(' + m![1].replace(/;\s*(\/\/.*)?$/, '') + ')'); };
  const appPlain = fromApp('plain'), appColor = fromApp('cleanColor');
  for (const t of ['', ' a  b ', 'a'.repeat(109), 'a'.repeat(79) + '🐙b', '🐙'.repeat(90)]) assert.equal(appPlain(t), plain(t));
  for (const c of [null, 7, '', 'red', '#12', '#1a3', '#1A3F', '#12345', '#12AB56', '#1234567', '#12ab5678', '#123456789']) assert.equal(appColor(c), cleanColor(c), String(c));
});

test('cleanDoc drops dangling kids and bad links; output survives a round trip', () => {
  const d = cleanDoc({ root: 'r', nodes: { r: { text: 'R', kids: ['a', 'zz'] }, a: { text: 'A', kids: [], color: 'red' } }, links: [{ a: 'r', b: 'nope' }] })!;
  assert.deepEqual(d.nodes.r.kids, ['a']);
  assert.equal(d.nodes.a.color, undefined);
  assert.equal(d.links.length, 0);
  assert.deepEqual(cleanDoc(d), d);
  assert.equal(cleanDoc({ nodes: {} }), null);
});

test('outline with ids lists every idea once', () => {
  const d = docFromOutline('C', 'A\n  A1');
  const s = outlineWithIds(d);
  for (const id of Object.keys(d.nodes)) assert.ok(s.includes(`[${id}`));
});
