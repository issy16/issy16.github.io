// The hosted Mindsea MCP endpoint: MCP over HTTP (Streamable HTTP, stateless), signed in with Supabase OAuth 2.1.
// Web-standard Request -> Response, so the same code runs in the Supabase Edge Function (Deno) and in the Node tests.
//
// No token, or a bad one: 401 with WWW-Authenticate pointing to the protected-resource metadata below, which names
// Supabase Auth as the authorization server. MCP clients (Claude, etc.) read it, register themselves, send the person
// through the consent page in the app, and come back with a token for that person.
// With a token: every database call is made with that same token, so row-level security limits it to the person's
// own maps (and the OAuth rules in supabase/migrations/*_oauth_scope.sql keep it to maps only).
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { buildServer } from './server.ts';
import type { MapsDb } from './maps.ts';
import { METADATA_PATH } from './address.ts';

export interface Caller { userId: string; clientId: string | null }

export interface HttpOptions {
  /** This endpoint's public URL, e.g. https://<ref>.supabase.co/functions/v1/mcp */
  resource: string;
  /** Supabase Auth, e.g. https://<ref>.supabase.co/auth/v1 */
  authServer: string;
  /** Check a bearer token with Supabase Auth; null if it isn't valid (expired, altered), 'disconnected' if its session is gone. Throws if Auth can't be reached. */
  verify(token: string): Promise<Caller | 'disconnected' | null>;
  /** The maps of the person the token belongs to, read and written with that token. */
  dbFor(token: string, caller: Caller): MapsDb;
}

/** The largest request read. The biggest outline a tool takes (100,000 characters) fits several times over. */
export const MAX_BODY = 1_000_000;

/** The request with its body read into memory, or null if it is over MAX_BODY (it stops reading there). */
async function capped(req: Request): Promise<Request | null> {
  if (!req.body) return req;
  const parts: Uint8Array[] = []; let size = 0;
  const reader = req.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY) { await reader.cancel().catch(() => {}); return null; }
    parts.push(value);
  }
  const all = new Uint8Array(size); let at = 0;
  for (const part of parts) { all.set(part, at); at += part.byteLength; }
  return new Request(req.url, { method: req.method, headers: req.headers, body: all });
}

const CORS: Record<string, string> = {
  // Bearer tokens, no cookies: any origin may call, as with any public API. Browser-based MCP clients need this.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type, accept, mcp-protocol-version, mcp-session-id, last-event-id',
  'Access-Control-Expose-Headers': 'www-authenticate, mcp-session-id',
};

const withCors = (res: Response): Response => {
  const h = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) h.set(k, v);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
};

const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...CORS, ...extra } });

/** The id of the OAuth app a token was issued to (Supabase puts it in `client_id`); null for an ordinary sign-in. Read only after the token was verified. */
export function clientIdOf(token: string): string | null {
  try {
    const p = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const claims = JSON.parse(atob(p + '='.repeat((4 - p.length % 4) % 4)));
    return typeof claims.client_id === 'string' && claims.client_id ? claims.client_id : null;
  } catch { return null; }
}

// ChatGPT shows "Internal error" when a disconnected app gets a 401. It offers to connect again only if the tool call itself
// answers with this sign-in request, and the tools say they need a sign-in (`signIn` in server.ts):
// https://developers.openai.com/apps-sdk/build/auth (Triggering authentication UI). Every other client goes by the 401.
const isChatGpt = (req: Request) => /^openai-mcp\b/i.test(req.headers.get('User-Agent') || '');
const noMaps = async (): Promise<never> => { throw new Error('Not connected to Mindsea'); };
const NO_DB: MapsDb = { list: noMaps, get: noMaps, insert: noMaps, updateIf: noMaps };

async function serve(req: Request, db: MapsDb): Promise<Response> {
  const server = buildServer(db, { signIn: true });
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  try {
    return withCors(await transport.handleRequest(req));
  } finally {
    // the response body is complete (JSON mode), so closing now is safe
    transport.close().catch(() => {}); server.close().catch(() => {});
  }
}

/** One log line per request: which tool, whether it worked, how long it took. Never who, the token, or anything from a map. */
export async function handleMcp(req: Request, o: HttpOptions): Promise<Response> {
  const start = Date.now(), seen: Seen = {};
  let status = 500;
  try {
    const res = await answer(req, o, seen);
    status = res.status;
    if (seen.tool && status === 200) seen.toolFailed = (await res.clone().json().catch(() => null))?.result?.isError === true;
    return res;
  } catch (e) {
    console.error('request failed:', e instanceof Error ? e.message : e);
    return json(500, { error: 'server_error', error_description: 'Something went wrong in Mindsea. Try again shortly.' });
  } finally {
    if (req.method !== 'OPTIONS') console.log(JSON.stringify({ event: 'mcp', http: req.method, status, ...seen, ms: Date.now() - start }));
  }
}

interface Seen { method?: string; tool?: string; toolFailed?: boolean }
const label = (v: unknown) => typeof v === 'string' ? (/^[a-z_/]{1,40}$/i.test(v) ? v : 'other') : undefined;   // the client's words: only a plain name is logged

async function answer(req: Request, o: HttpOptions, seen: Seen): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const path = new URL(req.url).pathname;

  if (path.endsWith(METADATA_PATH)) {
    if (req.method !== 'GET') return json(405, { error: 'method_not_allowed' });
    return json(200, {
      resource: o.resource,
      authorization_servers: [o.authServer],
      bearer_methods_supported: ['header'],
      scopes_supported: ['email'],   // Supabase's scopes only shape the ID token; what the token can reach is set by the database rules
      resource_name: 'Mindsea',
      resource_documentation: 'https://mindsea.issy16.com/privacy/',
    }, { 'Cache-Control': 'public, max-age=3600' });
  }

  const challenge = (err?: string) => json(401, { error: err || 'unauthorized', error_description: 'Sign in to Mindsea' }, {
    'WWW-Authenticate': `Bearer resource_metadata="${o.resource}${METADATA_PATH}"` + (err ? `, error="${err}"` : ''),
  });
  const token = /^Bearer\s+(.+)$/i.exec(req.headers.get('Authorization') || '')?.[1]?.trim();
  if (!token) return challenge();
  const whole = await capped(req);
  if (!whole) return json(413, { error: 'too_large', error_description: 'That request is too big for Mindsea. Send the ideas in smaller parts.' });
  req = whole;
  if (req.method === 'POST') {
    const msg = await req.clone().json().catch(() => null);
    seen.method = Array.isArray(msg) ? 'batch' : label(msg?.method);
    if (msg?.method === 'tools/call') seen.tool = label(msg.params?.name);
  }
  let caller: Caller | 'disconnected' | null;
  try { caller = await o.verify(token); } catch (e) {
    // the token may be fine: a 401 here would make the client throw it away and ask the person to sign in again
    console.error('token check failed:', e instanceof Error ? e.message : e);
    return json(503, { error: 'temporarily_unavailable', error_description: 'Mindsea can’t check the sign-in right now. Try again shortly.' }, { 'Retry-After': '5' });
  }
  if (caller === 'disconnected' && req.method === 'POST' && isChatGpt(req)) {
    // the greeting and the tool list hold nothing of the person's; a tool call gets the sign-in request and never reaches a map
    const msg = await req.clone().json().catch(() => null);
    if (msg?.method === 'tools/call' && msg.id != null) return json(200, { jsonrpc: '2.0', id: msg.id, result: {
      content: [{ type: 'text', text: 'Mindsea was disconnected. Connect it again to use your maps.' }], isError: true,
      _meta: { 'mcp/www_authenticate': [`Bearer resource_metadata="${o.resource}${METADATA_PATH}", error="invalid_token", error_description="Connect Mindsea again to use your maps"`] },
    } });
    if (msg && !Array.isArray(msg)) return serve(req, NO_DB);
  }
  // only tokens issued to a connected app: the database limits those to maps, and the person can disconnect them
  if (!caller || caller === 'disconnected' || !caller.clientId) return challenge('invalid_token');

  // Stateless: a fresh server per request, nothing kept between requests. GET (a server-to-client stream) isn't offered.
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' }, { Allow: 'POST, OPTIONS' });
  return serve(req, o.dbFor(token, caller));
}
