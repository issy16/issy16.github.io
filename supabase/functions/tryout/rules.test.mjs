// Run: node --test supabase/functions/tryout/
import test from "node:test";
import assert from "node:assert/strict";
import { cleanIdeas, cleanOutline, cleanSearch, dayOf, embedInput, MAX_OUTLINE, rank, visitorOf } from "./rules.mjs";

test("an outline needs a selected idea and has a size limit", () => {
  assert.equal(cleanOutline("- Trip\n  - Food   ◀ SELECTED"), "- Trip\n  - Food   ◀ SELECTED");
  for (const bad of [undefined, 7, ["◀ SELECTED"], "", "- Trip", "◀ SELECTED".padEnd(MAX_OUTLINE + 1)]) assert.equal(cleanOutline(bad), null);
});
test("a search needs a question and ideas within the limits", () => {
  assert.deepEqual(cleanSearch({ query: "  rainy \n day ", ideas: ["a", "b"] }), { query: "rainy day", ideas: ["a", "b"] });
  const ok = Array(300).fill("x".repeat(100));
  assert.ok(cleanSearch({ query: "q", ideas: ok }));
  for (const bad of [null, {}, { query: " ", ideas: ["a"] }, { query: "q".repeat(501), ideas: ["a"] }, { query: "q" }, { query: "q", ideas: [] }, { query: "q", ideas: "abc" },
    { query: "q", ideas: ["a", 5] }, { query: "q", ideas: ["a", " "] }, { query: "q", ideas: ["x".repeat(1001)] }, { query: "q", ideas: [...ok, "x"] }, { query: "q", ideas: Array(31).fill("x".repeat(1000)) }]) assert.equal(cleanSearch(bad), null);
});
test("Claude's answer becomes at most 8 short ideas, and nothing else gets through", () => {
  assert.deepEqual(cleanIdeas('{"ideas":[" Night  market ","",3,"' + "x".repeat(201) + '","茶"],"essay":"…"}'), ["Night market", "茶"]);
  assert.equal(cleanIdeas(JSON.stringify({ ideas: Array(20).fill(0).map((_, i) => "i" + i) })).length, 8);
  for (const bad of ["", "Sure! Here is an essay", "{}", "null", '{"ideas":"x"}']) assert.equal(cleanIdeas(bad), null);
});
test("one visitor is an IPv4 address or an IPv6 /64", () => {
  assert.equal(visitorOf(" 1.2.3.4 "), "1.2.3.4");
  assert.equal(visitorOf("::ffff:1.2.3.4"), "1.2.3.4");
  assert.equal(visitorOf("2001:db8:0:12::1"), visitorOf("2001:0DB8:0000:0012:ffff:1:2:3"));
  assert.equal(visitorOf("2001:db8::1"), "2001:db8:0:0::/64");
  assert.notEqual(visitorOf("2001:db8:0:12::1"), visitorOf("2001:db8:0:13::1"));
  for (const bad of [undefined, null, "", "nonsense"]) assert.equal(visitorOf(bad), "unknown");
});
test("the day starts at midnight in Taiwan", () => {
  assert.equal(dayOf(Date.parse("2026-12-17T15:59:59Z")), "2026-12-17");
  assert.equal(dayOf(Date.parse("2026-12-17T16:00:00Z")), "2026-12-18");
});
test("the question goes first, then every idea in order, each with Voyage's own prompt", () => {
  assert.deepEqual(embedInput("rain?", ["a", "b"]), ["Represent the query for retrieving supporting documents: rain?", "Represent the document for retrieval: a", "Represent the document for retrieval: b"]);
});
test("closest first, with the original positions", () => {
  assert.deepEqual(rank([1, 0], [[0, 1], [1, 0], [.6, .8]], 2), [{ i: 1, score: 1 }, { i: 2, score: .6 }]);
});
