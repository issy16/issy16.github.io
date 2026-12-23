// Reading and writing rows of public.maps the same way the app's sync does.
// Row: { user_id, id, name, deleted, updated_ms, data: { created, map } }. Newest updated_ms wins in the app,
// and a deleted row stays deleted (database trigger), so this never writes to one.
import type { SupabaseClient } from '@supabase/supabase-js';
import { cleanDoc, plain, uid, type Doc } from './doc.ts';

export interface Row { id: string; name: string; deleted: boolean; updated_ms: number; data: { created?: number | null; map?: unknown } | null }

/** The few database calls the tools need; Supabase in real use, a fake in tests. */
export interface MapsDb {
  list(): Promise<Row[]>;
  get(id: string): Promise<Row | null>;
  insert(row: Row): Promise<void>;
  /** Write only if the row still has `expected` updated_ms and is not deleted. Returns false if it changed meanwhile. */
  updateIf(id: string, expected: number, patch: Pick<Row, 'name' | 'updated_ms' | 'data'>): Promise<boolean>;
}

export class NotSignedIn extends Error {
  constructor() { super('Not signed in to Mindsea. In the mindsea-mcp folder run: npm run login'); }
}

/**
 * `userId` says whose maps these are. Locally it's the saved session; hosted, it's the user the request's token belongs to
 * (the client then sends that token, so row-level security sees the same user).
 */
export function supabaseDb(sb: SupabaseClient, userId?: () => Promise<string>): MapsDb {
  const uidNow = userId || (async () => {
    let { data, error } = await sb.auth.getSession();
    // another MCP process on this computer refreshed the shared sign-in at the same moment: the new one is in the file
    if (!data.session && error?.name === 'AuthRefreshDiscardedError') ({ data } = await sb.auth.getSession());
    if (!data.session) throw new NotSignedIn();
    return data.session.user.id;
  });
  const cols = 'id,name,deleted,updated_ms,data';
  return {
    async list() {
      const user = await uidNow();
      const { data, error } = await sb.from('maps').select(cols).eq('user_id', user).eq('deleted', false);
      if (error) throw new Error(error.message);
      return (data || []) as Row[];
    },
    async get(id) {
      const user = await uidNow();
      const { data, error } = await sb.from('maps').select(cols).eq('user_id', user).eq('id', id).maybeSingle();
      if (error) throw new Error(error.message);
      return (data as Row) || null;
    },
    async insert(row) {
      const user = await uidNow();
      const { error } = await sb.from('maps').insert({ ...row, user_id: user });
      if (error) throw new Error(error.message);
    },
    async updateIf(id, expected, patch) {
      const user = await uidNow();
      const { data, error } = await sb.from('maps').update(patch)
        .eq('user_id', user).eq('id', id).eq('updated_ms', expected).eq('deleted', false).select('id');
      if (error) throw new Error(error.message);
      return !!data && data.length === 1;
    },
  };
}

export interface MapSummary { id: string; name: string; updated: string; ideas: number }

export async function listMaps(db: MapsDb): Promise<MapSummary[]> {
  const rows = await db.list();
  return rows.filter(r => !r.deleted)
    .sort((a, b) => Number(b.updated_ms) - Number(a.updated_ms))
    .map(r => {
      const d = cleanDoc(r.data?.map);
      return { id: r.id, name: r.name || 'Untitled map', updated: new Date(Number(r.updated_ms)).toISOString(), ideas: d ? Object.keys(d.nodes).length : 0 };
    });
}

export async function loadMap(db: MapsDb, id: string): Promise<{ row: Row; doc: Doc }> {
  const row = await db.get(id);
  if (!row || row.deleted) throw new Error(`No map with id ${id}. Use list_maps to see your maps.`);
  const doc = cleanDoc(row.data?.map);
  if (!doc) throw new Error(`Map ${id} could not be read`);
  return { row, doc };
}

export async function createMap(db: MapsDb, doc: Doc, now = Date.now()): Promise<string> {
  const clean = cleanDoc(doc)!;
  const id = uid();
  await db.insert({ id, name: plain(clean.nodes[clean.root].text) || 'Untitled map', deleted: false, updated_ms: now, data: { created: now, map: clean } });
  return id;
}

/**
 * Read, change, write back only if nobody else wrote in between; on a clash read again and redo the change once.
 * `change` may throw to refuse (e.g. unknown idea id); then nothing is written.
 */
export async function changeMap<T>(db: MapsDb, id: string, change: (doc: Doc) => T, now = () => Date.now()): Promise<{ result: T; doc: Doc }> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const { row, doc } = await loadMap(db, id);
    const result = change(doc);
    const clean = cleanDoc(doc);
    if (!clean) throw new Error('That change would break the map');
    const old = Number(row.updated_ms) || 0;
    const ok = await db.updateIf(id, old, {
      name: plain(clean.nodes[clean.root].text) || 'Untitled map',
      updated_ms: Math.max(now(), old + 1),
      data: { ...(row.data || {}), created: row.data?.created ?? old, map: clean },
    });
    if (ok) return { result, doc: clean };
  }
  throw new Error('The map changed on another device while saving. Read it again with get_map and retry.');
}
