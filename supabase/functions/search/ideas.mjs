// Turns a saved map into the texts that get embedded. Plain JS with no imports, so Deno and Node can both run it.
const SEP = " > ";
const MAX_CHARS = 1000;   // a very deep path keeps its end: the idea itself and its nearest parents

const flat = (t) => String(t ?? "").replace(/\s+/g, " ").trim();

/**
 * Every idea with text, as { id, content } where content is its path: "AI agents > Memory > Vector store".
 * Walks down from the center, then from each free idea. Each idea is visited once, so a damaged map with a loop still ends.
 * @param {any} map
 * @returns {{ id: string, content: string }[]}
 */
export function ideaTexts(map) {
  const nodes = map && typeof map === "object" && map.nodes;
  if (!nodes || typeof nodes !== "object") return [];
  const has = (id) => Object.hasOwn(nodes, id) && !!nodes[id];
  const free = Object.keys(nodes).filter((id) => id !== map.root && nodes[id] && nodes[id].parent == null);
  const stack = [map.root, ...free].filter(has).reverse().map((id) => ({ id, path: "" }));
  const seen = new Set(), out = [];
  while (stack.length) {
    const { id, path } = stack.pop();
    if (seen.has(id)) continue;
    seen.add(id);
    const text = flat(nodes[id].text);
    let here = text ? (path ? path + SEP + text : text) : path;
    if (here.length > MAX_CHARS) here = [...here].slice(-MAX_CHARS).join("");
    if (text) out.push({ id, content: here });
    const kids = Array.isArray(nodes[id].kids) ? nodes[id].kids : [];
    for (let i = kids.length - 1; i >= 0; i--) if (has(kids[i])) stack.push({ id: kids[i], path: here });
  }
  return out;
}

/** Same model and text, same hash: that idea doesn't need embedding again. */
export async function hashOf(model, content) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(model + "\n" + content));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Splits ideas into requests of at most maxItems ideas and about maxChars characters.
 * @template {{ content: string }} T
 * @param {T[]} list
 * @returns {T[][]}
 */
export function batches(list, maxItems = 128, maxChars = 8000) {
  const out = []; let cur = [], chars = 0;
  for (const it of list) {
    if (cur.length && (cur.length >= maxItems || chars + it.content.length > maxChars)) { out.push(cur); cur = []; chars = 0; }
    cur.push(it); chars += it.content.length;
  }
  if (cur.length) out.push(cur);
  return out;
}
