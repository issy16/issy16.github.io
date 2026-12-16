// Run: node --test supabase/functions/search/
import test from "node:test";
import assert from "node:assert/strict";
import { batches, hashOf, ideaTexts } from "./ideas.mjs";

const n = (text, parent, kids = []) => ({ text, parent, kids });
const texts = (map) => ideaTexts(map).map((i) => i.content);

test("each idea carries its path, in map order", () => {
  const map = { root: "r", nodes: { r: n("AI agents", null, ["a", "b"]), a: n("Memory", "r", ["c"]), b: n("Tools", "r"), c: n("Vector store", "a") } };
  assert.deepEqual(texts(map), ["AI agents", "AI agents > Memory", "AI agents > Memory > Vector store", "AI agents > Tools"]);
});
test("free ideas start their own path", () => {
  assert.deepEqual(texts({ root: "r", nodes: { r: n("Root", null), f: n("Free", null, ["g"]), g: n("Under", "f") } }), ["Root", "Free", "Free > Under"]);
});
test("empty ideas are skipped, their children are not", () => {
  assert.deepEqual(texts({ root: "r", nodes: { r: n("Root", null, ["e"]), e: n(" \n ", "r", ["k"]), k: n("Kid", "e") } }), ["Root", "Root > Kid"]);
});
test("line breaks become spaces; Chinese is kept", () => {
  assert.deepEqual(texts({ root: "r", nodes: { r: n("長期\n記憶", null) } }), ["長期 記憶"]);
});
test("loops, repeats and missing ids end safely", () => {
  assert.deepEqual(texts({ root: "r", nodes: { r: n("R", null, ["a", "a", "gone"]), a: n("A", "r", ["r", "a"]) } }), ["R", "R > A"]);
  for (const bad of [null, undefined, {}, { root: "x", nodes: {} }, { root: "r", nodes: { r: null } }]) assert.deepEqual(ideaTexts(bad), []);
});
test("a very deep map works and keeps the idea itself", () => {
  const nodes = {};
  for (let i = 0; i < 20000; i++) nodes["n" + i] = n("idea" + i, i ? "n" + (i - 1) : null, i < 19999 ? ["n" + (i + 1)] : []);
  const out = ideaTexts({ root: "n0", nodes });
  assert.equal(out.length, 20000);
  assert.ok(out.at(-1).content.endsWith("> idea19999") && out.at(-1).content.length <= 1000);
});
test("hash is stable and changes with text or model", async () => {
  const h = await hashOf("voyage-4", "a");
  assert.equal(h, await hashOf("voyage-4", "a"));
  assert.notEqual(h, await hashOf("voyage-4", "b"));
  assert.notEqual(h, await hashOf("voyage-5", "a"));
});
test("batches respect both limits and lose nothing", () => {
  const list = Array.from({ length: 300 }, (_, i) => ({ content: "x".repeat(i % 100) }));
  const b = batches(list, 128, 2000);
  assert.deepEqual(b.flat(), list);
  assert.ok(b.every((x) => x.length <= 128 && x.reduce((s, i) => s + i.content.length, 0) <= 2000));
  assert.deepEqual(batches([]), []);
});
