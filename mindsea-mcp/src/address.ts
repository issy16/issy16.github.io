// The endpoint's address, and the check that a request came through it. No imports: the Cloudflare gateway bundles this file.
export const METADATA_PATH = '/.well-known/oauth-protected-resource';

/** The one public address, served by the Cloudflare gateway (../gateway), which passes requests on to the Edge Function. */
export const PUBLIC_RESOURCE = 'https://mcp.mindsea.issy16.com/mcp';
/** Carries MCP_GATEWAY_KEY, the secret only the gateway and the function know. */
export const GATEWAY_KEY_HEADER = 'x-mindsea-gateway-key';

const digest = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
/** Compared as hashes, every byte, so the time taken says nothing about the key. */
async function same(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/**
 * The function's own address skips the gateway's rate limits, so calls made straight to it are refused: 410, naming the
 * public address. Null: the request came through the gateway. With no key set nothing gets in, rather than everything.
 */
export async function refuseDirect(req: Request, key: string | undefined): Promise<Response | null> {
  const answer = (status: number, error: string, words: string) => new Response(JSON.stringify({ error, error_description: words }), {
    status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' },
  });
  if (!key) {
    console.error('MCP_GATEWAY_KEY is not set: refusing every request');
    return answer(503, 'temporarily_unavailable', 'Mindsea can’t be reached right now. Try again shortly.');
  }
  if (await same(req.headers.get(GATEWAY_KEY_HEADER) || '', key)) return null;
  return answer(410, 'gone', `The Mindsea MCP server has moved to ${PUBLIC_RESOURCE}. Remove this connection and add that address.`);
}
