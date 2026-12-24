// Map helpers ported from mindsea/index.html, so maps written here look exactly like maps the app writes.
// Keep in step with: uid, plain, cleanColor, IDEA_MAX, cleanDoc, parseOutline, fixTop, outline.

export type Side = 1 | -1;
export interface Idea {
  id: string; text: string; parent: string | null; kids: string[]; x: number; y: number;
  color?: string; side?: Side; collapsed?: boolean;
}
export interface Link { id: string; a: string; b: string; label: string; dir: 'both' | 'to' | 'none' }
export interface Doc { root: string; nodes: Record<string, Idea>; links: Link[] }

export const IDEA_MAX = 200;
/** What an account can keep, enforced by the database (supabase/migrations/*_map_limits.sql) and the same in mindsea/index.html. */
export const MAP_BYTES = 100 * 1024, MAPS_MAX = 30;
/** Adding stops a little earlier, so colors, links and moved ideas still save in a full map. */
export const MAP_ROOM = MAP_BYTES - 2048;
/** A value's size as the database measures it: its JSON text, with a space after every comma and colon. */
export function jsonBytes(value: unknown): number {
  const json = JSON.stringify(value);
  let spaces = 0;
  const walk = (v: any) => {
    if (!v || typeof v !== 'object') return;
    const kids = Object.values(v);
    spaces += Array.isArray(v) ? Math.max(0, kids.length - 1) : Math.max(0, 2 * kids.length - 1);
    kids.forEach(walk);
  };
  walk(JSON.parse(json));
  return new TextEncoder().encode(json).length + spaces;
}
export const PALETTE: [string, string][] = [['Pink', '#ff5c97'], ['Coral', '#ff9b6e'], ['Kelp', '#7fe3a4'], ['Sea', '#53d8ea'], ['Jelly', '#ab8dff'], ['Pearl', '#e6e3f0']];

export const uid = () => Math.random().toString(36).slice(2, 10).padEnd(8, '0');
export const ideaLen = (s: string) => [...(s || '')].length;
/** One line, first 80 characters: a map's name in the maps list. Cut by whole characters, so an emoji is never split. */
export const plain = (s: string) => [...(s || '').replace(/\s+/g, ' ').trim()].slice(0, 80).join('');

/** A CSS hex color (3, 4, 6 or 8 digits) as lowercase #rrggbb, or null if it isn't one. Transparency is dropped: Mindsea has none. */
export function cleanColor(c: unknown): string | null {
  const m = typeof c === 'string' && /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(c);
  if (!m) return null;
  const h = m[1].toLowerCase();
  return '#' + (h.length < 6 ? [...h.slice(0, 3)].map(x => x + x).join('') : h.slice(0, 6));
}
/** True for a hex color that carries transparency (#rgba or #rrggbbaa). */
export const hasAlpha = (c: string) => /^#([0-9a-f]{4}|[0-9a-f]{8})$/i.test(c);

/** Normalize a stored map: drop dangling ids, cap text, keep only known fields. Returns null if it isn't a map. */
export function cleanDoc(d: any): Doc | null {
  if (!d || typeof d !== 'object' || !d.nodes || !d.root || !d.nodes[d.root]) return null;
  const out: Doc = { root: d.root, nodes: {}, links: [] };
  const walk = (id: string, parent: string | null) => {
    const s = d.nodes[id]; if (!s || out.nodes[id]) return;
    const n: Idea = { id, text: String(s.text == null ? '' : s.text).slice(0, 2000), parent, kids: [], x: +s.x || 0, y: +s.y || 0 };
    const color = cleanColor(s.color); if (color) n.color = color;
    if (s.side === 1 || s.side === -1) n.side = s.side;
    if (s.collapsed) n.collapsed = true;
    out.nodes[id] = n;
    (Array.isArray(s.kids) ? s.kids : []).forEach((k: string) => { if (d.nodes[k] && !out.nodes[k]) { n.kids.push(k); walk(k, id); } });
  };
  walk(d.root, null);
  Object.keys(d.nodes).forEach(id => { const s = d.nodes[id]; if (!out.nodes[id] && s && s.parent == null) walk(id, null); });
  out.links = (Array.isArray(d.links) ? d.links : []).filter((l: any) => l && out.nodes[l.a] && out.nodes[l.b] && l.a !== l.b)
    .map((l: any) => ({ id: String(l.id || uid()), a: l.a, b: l.b, label: String(l.label || '').slice(0, 60), dir: ['both', 'to', 'none'].includes(l.dir) ? l.dir : 'both' }));
  return out;
}

export function makeDoc(text: string): Doc {
  const id = uid();
  return { root: id, nodes: { [id]: { id, text, parent: null, kids: [], x: 0, y: 0 } }, links: [] };
}

/** Refuse text over the idea limit, naming every piece that is too long. Nothing is ever cut without saying so. */
function refuseLong(items: { where: string; text: string }[]): void {
  const long = items.filter(i => ideaLen(i.text) > IDEA_MAX);
  if (!long.length) return;
  throw new Error(`Nothing was saved. An idea holds up to ${IDEA_MAX} characters; shorten or split these and try again:\n` +
    long.map(i => `- ${i.where} (${ideaLen(i.text)} characters): “${[...i.text].slice(0, 40).join('')}…”`).join('\n'));
}

/** Where the app's top-level side and color rules say a new idea under `pid` goes. */
function sideFor(d: Doc, pid: string): Side {
  const p = d.nodes[pid];
  if (pid === d.root) {
    const right = p.kids.filter(k => d.nodes[k].side !== -1).length, left = p.kids.length - right;
    return left < right ? -1 : 1;
  }
  if (p.side) return p.side;
  return Math.sign(p.x - d.nodes[d.root].x) === -1 ? -1 : 1;
}
function nextColor(d: Doc): string {
  const used = d.nodes[d.root].kids.length;
  return PALETTE[used % 5][1];
}

/** Add one idea under `pid` with a rough position (the app's Tidy can neaten it). Returns the new id. */
export function addIdea(d: Doc, pid: string, text: string): string {
  const p = d.nodes[pid];
  if (!p) throw new Error(`No idea with id ${pid} in this map`);
  const id = uid(), side = sideFor(d, pid);
  const n: Idea = { id, text, parent: pid, kids: [], x: 0, y: 0 };
  if (pid === d.root) { n.side = side; n.color = nextColor(d); }
  const sibs = p.kids.filter(k => (Math.sign(d.nodes[k].x - p.x) || 1) === side);
  n.x = p.x + side * (pid === d.root ? 260 : 220);
  n.y = sibs.length ? Math.max(...sibs.map(k => d.nodes[k].y)) + 50 : p.y;
  d.nodes[id] = n; p.kids.push(id); p.collapsed = false;
  return id;
}

interface OutlineItem { ind: number; text: string; line: number }
export function outlineItems(text: string): OutlineItem[] {
  return String(text || '').split(/\r?\n/).map((l, i) => {
    const m = l.replace(/\t/g, '    ').match(/^(\s*)(.*)$/)!;
    const t = m[2].replace(/^(#{1,6}|[-*+•]|\d+[.)])\s+/, '').trim();
    return { ind: m[1].length + ((m[2].match(/^#+/) || [''])[0].length * 2), text: t, line: i + 1 };
  }).filter(i => i.text);
}

const linesOf = (items: OutlineItem[]) => items.map(i => ({ where: `outline line ${i.line}`, text: i.text }));

/** Add an indented outline under `pid`, all of it or (if an idea is too long) none. Returns the ids added, in order. */
export function addOutline(d: Doc, pid: string, text: string): string[] {
  const items = outlineItems(text); if (!items.length) return [];
  refuseLong(linesOf(items));
  const added: string[] = [];
  const base = Math.min(...items.map(i => i.ind));
  const stack: { ind: number; id: string }[] = [{ ind: base - 1, id: pid }];
  for (const it of items) {
    while (stack.length > 1 && stack[stack.length - 1].ind >= it.ind) stack.pop();
    const id = addIdea(d, stack[stack.length - 1].id, it.text);
    added.push(id); stack.push({ ind: it.ind, id });
  }
  return added;
}

/** New map: title is the center idea, outline (optional) goes under it. */
export function docFromOutline(title: string, outline = ''): Doc {
  title = String(title ?? '').trim();
  refuseLong([{ where: 'title', text: title }, ...linesOf(outlineItems(outline))]);
  const d = makeDoc(title || 'Untitled map');
  addOutline(d, d.root, outline);
  return d;
}

export function subtree(d: Doc, id: string): string[] {
  const out: string[] = [], walk = (k: string) => { out.push(k); d.nodes[k].kids.forEach(walk); };
  if (d.nodes[id]) walk(id);
  return out;
}

export function deleteIdea(d: Doc, id: string): number {
  if (!d.nodes[id]) throw new Error(`No idea with id ${id} in this map`);
  if (id === d.root) throw new Error('The center idea can’t be deleted');
  const gone = new Set(subtree(d, id));
  const p = d.nodes[id].parent;
  if (p && d.nodes[p]) d.nodes[p].kids = d.nodes[p].kids.filter(k => k !== id);
  gone.forEach(k => delete d.nodes[k]);
  d.links = d.links.filter(l => !gone.has(l.a) && !gone.has(l.b));
  return gone.size;
}

export function moveIdea(d: Doc, id: string, newParent: string): void {
  const n = d.nodes[id], np = d.nodes[newParent];
  if (!n) throw new Error(`No idea with id ${id} in this map`);
  if (!np) throw new Error(`No idea with id ${newParent} in this map`);
  if (id === d.root) throw new Error('The center idea can’t be moved');
  if (subtree(d, id).includes(newParent)) throw new Error('Can’t move an idea under itself or one of its own ideas');
  if (n.parent === newParent) return;
  if (n.parent && d.nodes[n.parent]) d.nodes[n.parent].kids = d.nodes[n.parent].kids.filter(k => k !== id);
  n.parent = newParent; np.kids.push(id); np.collapsed = false;
  const side = sideFor(d, newParent);
  if (newParent === d.root) { n.side = side; n.color = n.color || nextColor(d); } else delete n.side;
  // keep the moved branch's shape, next to its new parent and growing outward on that side
  const sibs = np.kids.filter(k => k !== id && (Math.sign(d.nodes[k].x - np.x) || 1) === side);
  const tx = np.x + side * (newParent === d.root ? 260 : 220);
  const ty = sibs.length ? Math.max(...sibs.map(k => d.nodes[k].y)) + 50 : np.y;
  const dx = tx - n.x, dy = ty - n.y;
  subtree(d, id).forEach(k => { d.nodes[k].x += dx; d.nodes[k].y += dy; if (k !== id) delete d.nodes[k].side; });
  // branches that now point back at the center are mirrored around the moved idea; heights and spacing stay
  n.kids.filter(k => (d.nodes[k].x - n.x) * side < 0)
    .forEach(k => subtree(d, k).forEach(j => { d.nodes[j].x = 2 * n.x - d.nodes[j].x; }));
}

export function editIdea(d: Doc, id: string, change: { text?: string; color?: string | null }): void {
  const n = d.nodes[id];
  if (!n) throw new Error(`No idea with id ${id} in this map`);
  if (change.text !== undefined) {
    const t = String(change.text).trim();
    if (!t) throw new Error('An idea can’t be empty');
    if (ideaLen(t) > IDEA_MAX) throw new Error(`An idea holds up to ${IDEA_MAX} characters (this one has ${ideaLen(t)})`);
    n.text = t;
  }
  if (change.color !== undefined) {
    if (change.color === null) { delete n.color; return; }
    const hit = PALETTE.find(([nm, hex]) => nm.toLowerCase() === change.color!.toLowerCase() || hex === change.color!.toLowerCase());
    const hex = hit ? hit[1] : cleanColor(change.color);
    if (!hex) throw new Error(`Unknown color “${change.color}”. Use a hex like #53d8ea or one of: ${PALETTE.map(p => p[0]).join(', ')}`);
    n.color = hex;
  }
}

/** Indented outline with ids, for an AI to read and refer back to. */
export function outlineWithIds(d: Doc): string {
  const line = (id: string, depth: number): string => {
    const n = d.nodes[id];
    const extra = [n.color ? PALETTE.find(p => p[1] === n.color)?.[0] ?? n.color : '', n.collapsed ? 'collapsed' : ''].filter(Boolean).join(', ');
    return '  '.repeat(depth) + `- ${n.text.replace(/\n+/g, ' ')}  [${id}${extra ? '; ' + extra : ''}]\n` + n.kids.map(k => line(k, depth + 1)).join('');
  };
  let s = line(d.root, 0);
  Object.values(d.nodes).filter(n => n.parent == null && n.id !== d.root).forEach(f => { s += '\n' + line(f.id, 0); });
  if (d.links.length) s += '\nLinks\n' + d.links.map(l => `- ${plain(d.nodes[l.a].text)} [${l.a}] ${l.dir === 'to' ? '→' : l.dir === 'none' ? '—' : '↔'} ${plain(d.nodes[l.b].text)} [${l.b}]${l.label ? ' (' + l.label + ')' : ''}`).join('\n') + '\n';
  return s;
}
