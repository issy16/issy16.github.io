// The Mindsea MCP tools. Built on a MapsDb so tests can run them without the network.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { addOutline, deleteIdea, docFromOutline, editIdea, moveIdea, outlineWithIds, capText, IDEA_MAX, PALETTE } from './doc.ts';
import { changeMap, createMap, listMaps, loadMap, type MapsDb } from './maps.ts';

const COLORS = PALETTE.map(p => p[0]).join(', ');
const OUTLINE_HELP = 'Indented outline, one idea per line; indent (2 spaces or a tab) to nest. Bullets like "- ", "* ", "1." are optional. ' +
  `Each idea holds up to ${IDEA_MAX} characters; longer ones are cut.`;

const text = (s: string) => ({ content: [{ type: 'text' as const, text: s }] });
const fail = (e: unknown) => ({ content: [{ type: 'text' as const, text: e instanceof Error ? e.message : String(e) }], isError: true });
const safe = <A>(fn: (a: A) => Promise<ReturnType<typeof text>>) => async (a: A) => { try { return await fn(a); } catch (e) { return fail(e); } };

export function buildServer(db: MapsDb): McpServer {
  const server = new McpServer({ name: 'mindsea', version: '0.1.0' }, {
    instructions: 'Mindsea is the user\'s mind-map app. Each map is a tree of ideas around a center idea; the map\'s name is the center idea\'s text. ' +
      'Call list_maps to find a map, get_map to read it with idea ids, then use those ids to add, edit, move or delete ideas. ' +
      'Changes appear live in any open Mindsea tab. New ideas get a rough position; the user can press Tidy in the app.',
  });

  server.registerTool('list_maps', {
    title: 'List maps',
    description: 'List the user\'s Mindsea maps, newest first: id, name, last update, number of ideas.',
    annotations: { readOnlyHint: true },
  }, safe(async () => {
    const maps = await listMaps(db);
    if (!maps.length) return text('No maps yet.');
    return text(maps.map(m => `${m.id}  ${m.name}  (${m.ideas} ideas, updated ${m.updated})`).join('\n'));
  }));

  server.registerTool('get_map', {
    title: 'Read a map',
    description: 'Read one map. "outline" (default) gives an indented outline with each idea\'s id in [brackets]; "json" gives the stored map.',
    inputSchema: { map_id: z.string().describe('Map id from list_maps'), format: z.enum(['outline', 'json']).optional() },
    annotations: { readOnlyHint: true },
  }, safe(async ({ map_id, format }) => {
    const { row, doc } = await loadMap(db, map_id);
    if (format === 'json') return text(JSON.stringify({ id: row.id, name: row.name, map: doc }, null, 2));
    return text(`Map ${row.id}: ${row.name}\n\n${outlineWithIds(doc)}`);
  }));

  server.registerTool('create_map', {
    title: 'Create a map',
    description: `Create a new map. The title becomes the center idea. ${OUTLINE_HELP}`,
    inputSchema: { title: z.string().min(1), outline: z.string().optional().describe('Ideas under the center, as an indented outline') },
  }, safe(async ({ title, outline }) => {
    const doc = docFromOutline(title, outline || '');
    const id = await createMap(db, doc);
    return text(`Created map ${id} with ${Object.keys(doc.nodes).length} ideas.\n\n${outlineWithIds(doc)}`);
  }));

  server.registerTool('add_ideas', {
    title: 'Add ideas',
    description: `Add ideas under an existing idea. ${OUTLINE_HELP} Top-level lines go directly under parent_id.`,
    inputSchema: {
      map_id: z.string(),
      parent_id: z.string().optional().describe('Idea id from get_map; omit to add under the center idea'),
      outline: z.string().min(1),
    },
  }, safe(async ({ map_id, parent_id, outline }) => {
    const { result, doc } = await changeMap(db, map_id, d => {
      const added = addOutline(d, parent_id || d.root, outline);
      if (!added.length) throw new Error('The outline has no ideas in it');
      return added;
    });
    return text(`Added ${result.length} ${result.length === 1 ? 'idea' : 'ideas'}.\n\n${outlineWithIds(doc)}`);
  }));

  server.registerTool('edit_idea', {
    title: 'Edit an idea',
    description: `Change an idea's text and/or color. Colors: ${COLORS}, or a hex like #53d8ea; "none" removes the color.`,
    inputSchema: { map_id: z.string(), idea_id: z.string(), text: z.string().optional(), color: z.string().optional() },
  }, safe(async ({ map_id, idea_id, text: t, color }) => {
    if (t === undefined && color === undefined) throw new Error('Give text, color, or both');
    await changeMap(db, map_id, d => editIdea(d, idea_id, { text: t, color: color === undefined ? undefined : color.toLowerCase() === 'none' ? null : color }));
    return text('Idea updated.');
  }));

  server.registerTool('rename_map', {
    title: 'Rename a map',
    description: 'Rename a map. In Mindsea the name is the center idea\'s text, so this changes the center idea.',
    inputSchema: { map_id: z.string(), name: z.string().min(1) },
  }, safe(async ({ map_id, name }) => {
    await changeMap(db, map_id, d => editIdea(d, d.root, { text: capText(name) }));
    return text('Map renamed.');
  }));

  server.registerTool('move_idea', {
    title: 'Move an idea',
    description: 'Move an idea (with everything under it) to a new parent idea in the same map.',
    inputSchema: { map_id: z.string(), idea_id: z.string(), new_parent_id: z.string() },
  }, safe(async ({ map_id, idea_id, new_parent_id }) => {
    const { doc } = await changeMap(db, map_id, d => moveIdea(d, idea_id, new_parent_id));
    return text(`Idea moved.\n\n${outlineWithIds(doc)}`);
  }));

  server.registerTool('delete_idea', {
    title: 'Delete an idea',
    description: 'Delete an idea and every idea under it. The center idea can\'t be deleted. Deleting whole maps is only possible in the app.',
    inputSchema: { map_id: z.string(), idea_id: z.string() },
    annotations: { destructiveHint: true },
  }, safe(async ({ map_id, idea_id }) => {
    const { result } = await changeMap(db, map_id, d => deleteIdea(d, idea_id));
    return text(`Deleted ${result} ${result === 1 ? 'idea' : 'ideas'}.`);
  }));

  return server;
}
