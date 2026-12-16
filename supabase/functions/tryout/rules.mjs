// Rules for try-outs: what a visitor may send, who counts as one visitor, and how ideas are ranked.
// Plain JS with no imports, so Deno and Node can both run it.
export const SELECTED = "◀ SELECTED";
export const MAX_OUTLINE = 20_000, MAX_QUERY = 500, MAX_IDEAS = 300, MAX_IDEA = 1000, MAX_IDEA_CHARS = 30_000;
export const MAX_NEW = 8, IDEA_MAX = 200;

const flat = (t) => String(t ?? "").replace(/\s+/g, " ").trim();

/** The map outline from the page, or null when it's missing, too long or has no selected idea. */
export function cleanOutline(v) {
  return typeof v === "string" && v.length <= MAX_OUTLINE && v.includes(SELECTED) ? v : null;
}

/** The question and ideas to search, or null when anything is missing or over a limit. Positions in `ideas` are kept. */
export function cleanSearch(body) {
  const query = typeof body?.query === "string" ? flat(body.query) : "";
  const ideas = body?.ideas;
  if (!query || query.length > MAX_QUERY || !Array.isArray(ideas) || !ideas.length || ideas.length > MAX_IDEAS) return null;
  let chars = 0;
  for (const t of ideas) {
    if (typeof t !== "string" || !t.trim() || t.length > MAX_IDEA) return null;
    chars += t.length;
  }
  return chars <= MAX_IDEA_CHARS ? { query, ideas } : null;
}

/** Claude's JSON answer as a short list of short ideas. Anything else is dropped; null when it isn't the expected JSON. */
export function cleanIdeas(text) {
  let list;
  try { list = JSON.parse(text)?.ideas; } catch { return null; }
  if (!Array.isArray(list)) return null;
  return list.filter((t) => typeof t === "string").map(flat).filter((t) => t && [...t].length <= IDEA_MAX).slice(0, MAX_NEW);
}

/** One visitor = one IPv4 address, or one IPv6 /64 (a single home or phone gets a whole /64 to pick from). */
export function visitorOf(ip) {
  const s = String(ip ?? "").trim().toLowerCase().replace(/%.*$/, "");
  const v4 = s.match(/^(?:::ffff:)?(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (v4) return v4[1];
  if (!s.includes(":")) return "unknown";   // everyone we can't tell apart shares one allowance
  const [head, tail] = s.split("::");
  const a = head ? head.split(":") : [], b = tail ? tail.split(":") : [];
  const all = tail === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b];
  return all.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":") + "::/64";
}

/** The day in Taiwan, when the limits start over: "2026-12-17". */
export function dayOf(ms) { return new Date(ms + 8 * 3600e3).toISOString().slice(0, 10); }

/**
 * The question, then the ideas, as one Voyage request. `input_type` covers a whole request, so it is left out and the prompts
 * Voyage would add for it are written here instead (docs.voyageai.com/docs/embeddings).
 */
export function embedInput(query, ideas) {
  return ["Represent the query for retrieving supporting documents: " + query, ...ideas.map((t) => "Represent the document for retrieval: " + t)];
}

/** The closest vectors first, as { i, score } with i the position in `docs`. Voyage vectors have length 1, so a dot product is enough. */
export function rank(query, docs, top) {
  return docs.map((d, i) => ({ i, score: d.reduce((s, x, k) => s + x * query[k], 0) }))
    .sort((a, b) => b.score - a.score).slice(0, top);
}
