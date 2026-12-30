// The Mindsea MCP tools. Built on a MapsDb so tests can run them without the network.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { addOutline, deleteIdea, docFromOutline, editIdea, moveIdea, outlineWithIds, hasAlpha, IDEA_MAX, MAPS_MAX, PALETTE } from './doc.ts';
import { changeMap, createMap, listMaps, loadMap, type MapsDb } from './maps.ts';

const COLORS = PALETTE.map(p => p[0]).join(', ');
const OUTLINE_HELP = 'Indented outline, one idea per line; indent (2 spaces or a tab) to nest. Bullets like "- ", "* ", "1." are optional. ' +
  `Each idea holds up to ${IDEA_MAX} characters; if any is longer, nothing is saved and the error lists the lines to shorten. A map holds up to 100 KB, about 600 short ideas.`;

// What each tool can do to the person's maps, stated in full because ChatGPT's review requires all three.
// openWorld is false: the tools reach only the person's own maps, never the public internet.
// destructive is false only for purely additive writes (OpenAI's guidelines); anything that overwrites or removes is true.
// idempotent: the same call again changes nothing more. True for reads and for edit, rename, move and delete; create and add make another copy.
const READS = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const ADDS = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };   // only adds, nothing is lost: create, add
const REPLACES = { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false };  // overwrites or removes: edit, rename, move (the old parent), delete

// Size limits, well above real use. An idea's own limit (IDEA_MAX) is checked later, with a message that says what to shorten.
const ID = z.string().min(1).max(100), SHORT = z.string().max(2000), OUTLINE = z.string().max(100_000);

const text = (s: string) => ({ content: [{ type: 'text' as const, text: s }] });
const fail = (e: unknown) => ({ content: [{ type: 'text' as const, text: e instanceof Error ? e.message : String(e) }], isError: true });
const safe = <A>(fn: (a: A) => Promise<ReturnType<typeof text>>) => async (a: A) => { try { return await fn(a); } catch (e) { return fail(e); } };

/** `signIn`: the hosted version, where every tool needs the person's OAuth sign-in and says so in the form ChatGPT reads. */
export function buildServer(db: MapsDb, { signIn = false } = {}): McpServer {
  const _meta = signIn ? { securitySchemes: [{ type: 'oauth2', scopes: ['email'] }] } : undefined;
  const server = new McpServer({ name: 'mindsea', version: '0.1.0' }, {
    instructions: 'Mindsea is the user\'s mind-map app. Each map is a tree of ideas around a center idea; the map\'s name is the center idea\'s text. ' +
      'Call list_maps to find a map, get_map to read it with idea ids, then use those ids to add, edit, move or delete ideas. ' +
      'Changes appear live in any open Mindsea tab. New ideas get a rough position; the user can press Tidy in the app.',
  });

  server.registerTool('list_maps', {
    _meta,
    title: 'List maps',
    description: 'List the user\'s Mindsea maps, newest first: id, name, last update, number of ideas. The name is the first 80 characters of the center idea; get_map has all of it.',
    annotations: READS,
  }, safe(async () => {
    const maps = await listMaps(db);
    if (!maps.length) return text('No maps yet.');
    return text(maps.map(m => `${m.id}  ${m.name}  (${m.ideas} ideas, updated ${m.updated})`).join('\n'));
  }));

  server.registerTool('get_map', {
    _meta,
    title: 'Read a map',
    description: 'Read one map. "outline" (default) gives an indented outline with each idea\'s id in [brackets]; "json" gives the stored map.',
    inputSchema: { map_id: ID.describe('Map id from list_maps'), format: z.enum(['outline', 'json']).optional() },
    annotations: READS,
  }, safe(async ({ map_id, format }) => {
    const { row, doc } = await loadMap(db, map_id);
    if (format === 'json') return text(JSON.stringify({ id: row.id, name: row.name, map: doc }, null, 2));
    return text(`Map ${row.id}: ${row.name}\n\n${outlineWithIds(doc)}`);
  }));

  server.registerTool('create_map', {
    _meta,
    title: 'Create a map',
    description: `Create a new map. The title becomes the center idea. Calling it again creates another map. An account holds up to ${MAPS_MAX} maps. ${OUTLINE_HELP}`,
    inputSchema: { title: SHORT.min(1), outline: OUTLINE.optional().describe('Ideas under the center, as an indented outline') },
    annotations: ADDS,
  }, safe(async ({ title, outline }) => {
    const doc = docFromOutline(title, outline || '');
    const id = await createMap(db, doc);
    return text(`Created map ${id} with ${Object.keys(doc.nodes).length} ideas.\n\n${outlineWithIds(doc)}`);
  }));

  server.registerTool('add_ideas', {
    _meta,
    title: 'Add ideas',
    description: `Add ideas under an existing idea. ${OUTLINE_HELP} Top-level lines go directly under parent_id. Calling it again adds the ideas again.`,
    inputSchema: {
      map_id: ID,
      parent_id: ID.optional().describe('Idea id from get_map; omit to add under the center idea'),
      outline: OUTLINE.min(1),
    },
    annotations: ADDS,
  }, safe(async ({ map_id, parent_id, outline }) => {
    const { result, doc } = await changeMap(db, map_id, d => {
      const added = addOutline(d, parent_id || d.root, outline);
      if (!added.length) throw new Error('The outline has no ideas in it');
      return added;
    });
    return text(`Added ${result.length} ${result.length === 1 ? 'idea' : 'ideas'}.\n\n${outlineWithIds(doc)}`);
  }));

  server.registerTool('edit_idea', {
    _meta,
    title: 'Edit an idea',
    description: `Change an idea's text and/or color. Colors: ${COLORS}, or a hex like #53d8ea (transparency is dropped); "none" removes the color. Text holds up to ${IDEA_MAX} characters.`,
    inputSchema: { map_id: ID, idea_id: ID, text: SHORT.optional(), color: z.string().max(40).optional() },
    annotations: REPLACES,
  }, safe(async ({ map_id, idea_id, text: t, color }) => {
    if (t === undefined && color === undefined) throw new Error('Give text, color, or both');
    await changeMap(db, map_id, d => editIdea(d, idea_id, { text: t, color: color === undefined ? undefined : color.toLowerCase() === 'none' ? null : color }));
    return text('Idea updated.' + (color && hasAlpha(color) ? ' Mindsea has no transparency, so that part of the color was dropped.' : ''));
  }));

  server.registerTool('rename_map', {
    _meta,
    title: 'Rename a map',
    description: 'Rename a map. In Mindsea the name is the center idea\'s text, so this changes the center idea ' +
      `(up to ${IDEA_MAX} characters). The maps list shows the first 80.`,
    inputSchema: { map_id: ID, name: SHORT.min(1) },
    annotations: REPLACES,
  }, safe(async ({ map_id, name }) => {
    await changeMap(db, map_id, d => editIdea(d, d.root, { text: name }));
    return text('Map renamed.');
  }));

  server.registerTool('move_idea', {
    _meta,
    title: 'Move an idea',
    description: 'Move an idea (with everything under it) to a new parent idea in the same map.',
    inputSchema: { map_id: ID, idea_id: ID, new_parent_id: ID },
    annotations: REPLACES,
  }, safe(async ({ map_id, idea_id, new_parent_id }) => {
    const { doc } = await changeMap(db, map_id, d => moveIdea(d, idea_id, new_parent_id));
    return text(`Idea moved.\n\n${outlineWithIds(doc)}`);
  }));

  server.registerTool('delete_idea', {
    _meta,
    title: 'Delete an idea',
    description: 'Delete an idea and every idea under it. The center idea can\'t be deleted. Deleting whole maps is only possible in the app.',
    inputSchema: { map_id: ID, idea_id: ID },
    annotations: REPLACES,
  }, safe(async ({ map_id, idea_id }) => {
    const { result } = await changeMap(db, map_id, d => deleteIdea(d, idea_id));
    return text(`Deleted ${result} ${result === 1 ? 'idea' : 'ideas'}.`);
  }));

  return server;
}
