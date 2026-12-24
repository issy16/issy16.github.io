// The endpoint's two addresses. No imports: the Cloudflare gateway bundles this file.
export const METADATA_PATH = '/.well-known/oauth-protected-resource';

/** The public address, served by the Cloudflare gateway (../gateway), which passes requests on to this endpoint. */
export const PUBLIC_RESOURCE = 'https://mcp.mindsea.issy16.com/mcp';
export const GATEWAY_HEADER = 'x-mindsea-gateway';
/**
 * The address the client itself used: OAuth clients refuse sign-in metadata that names another one. `own` is this endpoint's
 * direct address, which keeps working for apps connected before the gateway. Anyone can send the header; it only picks
 * which of the two addresses their own answer names.
 */
export const resourceFor = (req: Request, own: string): string => req.headers.get(GATEWAY_HEADER) === '1' ? PUBLIC_RESOURCE : own;
