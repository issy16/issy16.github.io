// https://mcp.mindsea.issy16.com: the public address of the Mindsea MCP server, a Cloudflare Worker in front of the
// Supabase Edge Function that does the work. It exists for two things the function's own address can't do:
//   1. OpenAI checks who owns a server by reading a token at the root of its host, and supabase.co isn't ours.
//   2. Requests are counted here, before they cost a function call.
// It keeps nothing and logs nothing about people or maps. Sign-in is checked by the function, on every request.
import { GATEWAY_KEY_HEADER, METADATA_PATH } from '../src/address.ts';

interface Limiter { limit(o: { key: string }): Promise<{ success: boolean }> }
export interface Env {
  /** The Edge Function, e.g. https://<ref>.supabase.co/functions/v1/mcp */
  UPSTREAM: string;
  /** Secret, the same value as in Supabase: the function refuses requests without it. */
  MCP_GATEWAY_KEY?: string;
  /** From OpenAI's plugin portal (Verify Domain). Public by design. Empty: 404. */
  OPENAI_APPS_CHALLENGE?: string;
  PER_CONNECTION: Limiter;
  PER_ADDRESS: Limiter;
}

const PASS_ON = ['authorization', 'content-type', 'accept', 'user-agent', 'mcp-protocol-version', 'mcp-session-id', 'last-event-id'];
const ANSWER_TIMEOUT = 30_000;

const refuse = (status: number, error: string, words: string, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify({ error, error_description: words }), {
    status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store', ...extra },
  });

/** The connection is told apart by a hash of its token, so the token itself is never used as a key. */
async function keyOf(auth: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(auth));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function gateway(req: Request, env: Env, send: typeof fetch = fetch): Promise<Response> {
  const path = new URL(req.url).pathname;

  if (path === '/.well-known/openai-apps-challenge') {
    if (!env.OPENAI_APPS_CHALLENGE) return refuse(404, 'not_found', 'Nothing here');
    return new Response(env.OPENAI_APPS_CHALLENGE, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  }

  // Clients look for the sign-in metadata in three places: where the 401 points, and the two standard ones (RFC 9728).
  const metadata = [`/mcp${METADATA_PATH}`, METADATA_PATH, `${METADATA_PATH}/mcp`].includes(path);
  if (!metadata && path !== '/mcp' && path !== '/mcp/') return refuse(404, 'not_found', 'The Mindsea MCP server is at /mcp');

  if (req.method !== 'OPTIONS') {
    const auth = req.headers.get('Authorization');
    // The address limit is only a ceiling on floods: everyone using ChatGPT shares OpenAI's few addresses.
    const ok = (await env.PER_ADDRESS.limit({ key: req.headers.get('CF-Connecting-IP') || 'unknown' })).success
      && (!auth || (await env.PER_CONNECTION.limit({ key: await keyOf(auth) })).success);
    if (!ok) {
      console.log(JSON.stringify({ event: 'rate_limited', signed: !!auth }));
      return refuse(429, 'rate_limited', 'Too many requests to Mindsea. Wait a minute and try again.', { 'Retry-After': '60' });
    }
  }

  if (!env.MCP_GATEWAY_KEY) {
    console.error('MCP_GATEWAY_KEY is not set');
    return refuse(502, 'temporarily_unavailable', 'Mindsea can’t be reached right now. Try again shortly.', { 'Retry-After': '5' });
  }
  // x-mindsea-gateway is what function versions before the key looked for: it lets one of them be put back
  const headers = new Headers({ [GATEWAY_KEY_HEADER]: env.MCP_GATEWAY_KEY, 'x-mindsea-gateway': '1' });
  for (const h of PASS_ON) { const v = req.headers.get(h); if (v !== null) headers.set(h, v); }
  try {
    const hasBody = req.method !== 'GET' && req.method !== 'HEAD' && req.body;
    return await send(env.UPSTREAM + (metadata ? METADATA_PATH : ''), {
      method: req.method, headers, redirect: 'manual', signal: AbortSignal.timeout(ANSWER_TIMEOUT),
      ...(hasBody ? { body: req.body, duplex: 'half' } : {}),
    } as RequestInit);
  } catch (e) {
    console.error('upstream failed:', e instanceof Error ? e.name : 'unknown');
    return refuse(502, 'temporarily_unavailable', 'Mindsea can’t be reached right now. Try again shortly.', { 'Retry-After': '5' });
  }
}

export default { fetch: (req: Request, env: Env) => gateway(req, env) };
