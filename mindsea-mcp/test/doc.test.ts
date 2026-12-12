import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addOutline, cleanDoc, deleteIdea, docFromOutline, editIdea, IDEA_MAX, moveIdea, outlineWithIds, subtree } from '../src/doc.js';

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

test('ideas over the limit are cut on import, refused on edit', () => {
  const long = 'x'.repeat(IDEA_MAX + 50);
  const d = docFromOutline('C', long);
  const k = d.nodes[d.root].kids[0];
  assert.equal(d.nodes[k].text.length, IDEA_MAX);
  assert.throws(() => editIdea(d, k, { text: long }), /up to 200/);
  assert.throws(() => editIdea(d, k, { text: '  ' }), /empty/);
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
  const before = d.nodes[a2].x - d.nodes[a1].x;
  moveIdea(d, a1, b);
  assert.deepEqual(kidsText(d, b), ['A1']);
  assert.deepEqual(d.nodes[a].kids, []);
  assert.equal(d.nodes[a1].parent, b);
  assert.equal(d.nodes[a2].x - d.nodes[a1].x, before);
  assert.equal(d.nodes[a1].side, undefined);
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
