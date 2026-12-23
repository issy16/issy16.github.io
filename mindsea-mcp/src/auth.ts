// Sign-in for the MCP server: your own Mindsea account, kept in a private file on this computer.
// The keys below are the app's public ones (see mindsea/index.html SB_URL / SB_KEY): the database rules
// (row-level security on user_id) are what keep each account's maps to itself.
import { createClient, type SupabaseClient, type SupportedStorage } from '@supabase/supabase-js';
import { promises as fs, readFileSync, writeFileSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import ws from 'ws';   // supabase-js needs a WebSocket; Node 20 has none built in

export const SB_URL = process.env.MINDSEA_SB_URL || 'https://wrjmzbpbfstrxcveqked.supabase.co';
export const SB_KEY = process.env.MINDSEA_SB_KEY || 'sb_publishable_asHonNuHGicSdvhYBITVJw_X2c8lc1X';
export const SESSION_FILE = process.env.MINDSEA_SESSION_FILE || join(homedir(), '.config', 'mindsea-mcp', 'session.json');
export const CALLBACK_PORT = Number(process.env.MINDSEA_CALLBACK_PORT || 54899);
export const REDIRECT = `http://localhost:${CALLBACK_PORT}/callback`;

/** Key-value storage in one JSON file, readable only by you (mode 600). Written whole and swapped in, so another MCP process never reads half a file. */
export function fileStorage(file = SESSION_FILE): SupportedStorage {
  const read = (): Record<string, string> => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return {}; } };
  const write = (o: Record<string, string>) => {
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    const tmp = `${file}.${process.pid}.tmp`;
    rmSync(tmp, { force: true });
    writeFileSync(tmp, JSON.stringify(o, null, 2), { mode: 0o600 });
    renameSync(tmp, file);
  };
  return {
    getItem: k => read()[k] ?? null,
    setItem: (k, v) => { const o = read(); o[k] = v; write(o); },
    removeItem: k => { const o = read(); delete o[k]; write(o); },
  };
}

export function makeClient(storage: SupportedStorage = fileStorage()): SupabaseClient {
  return createClient(SB_URL, SB_KEY, {
    auth: { storage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: 'pkce' },
    realtime: { transport: ws as any },
  });
}

function openBrowser(url: string) {
  const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
  try { spawn(cmd, args, { stdio: 'ignore', detached: true }).unref(); } catch { /* the URL is printed too */ }
}

/** Wait for the sign-in redirect on localhost and return its ?code. */
function waitForCode(timeoutMs = 5 * 60_000): Promise<string> {
  return new Promise((resolve, reject) => {
    const srv = createServer((req, res) => {
      const u = new URL(req.url || '/', REDIRECT);
      if (u.pathname !== '/callback') { res.writeHead(404).end(); return; }
      const code = u.searchParams.get('code'), err = u.searchParams.get('error_description') || u.searchParams.get('error');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        .end(`<p style="font:16px system-ui;margin:3em">${code ? 'Signed in to Mindsea. You can close this tab.' : 'Sign-in failed: ' + String(err || 'no code').replace(/[<>&]/g, '')}</p>`);
      clearTimeout(t); srv.close();
      code ? resolve(code) : reject(new Error(String(err || 'No sign-in code came back')));
    });
    const t = setTimeout(() => { srv.close(); reject(new Error('Sign-in timed out after 5 minutes')); }, timeoutMs);
    srv.on('error', e => { clearTimeout(t); reject(e); });
    srv.listen(CALLBACK_PORT, '127.0.0.1');
  });
}

export async function login(opts: { email?: string } = {}): Promise<string> {
  const sb = makeClient();
  const codeP = waitForCode();
  if (opts.email) {
    const { error } = await sb.auth.signInWithOtp({ email: opts.email, options: { emailRedirectTo: REDIRECT, shouldCreateUser: false } });
    if (error) throw error;
    console.error(`Sign-in link sent to ${opts.email}. Open it on this computer.`);
  } else {
    const { data, error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: REDIRECT, skipBrowserRedirect: true } });
    if (error || !data.url) throw error || new Error('No sign-in URL');
    console.error(`Opening your browser to sign in. If it doesn't open, visit:\n${data.url}`);
    openBrowser(data.url);
  }
  const code = await codeP;
  const { data, error } = await sb.auth.exchangeCodeForSession(code);
  if (error || !data.session) throw error || new Error('Sign-in did not return a session');
  return data.session.user.email || data.session.user.id;
}

export async function logout(): Promise<void> {
  try { await makeClient().auth.signOut({ scope: 'local' }); } catch { /* fine: the file goes anyway */ }
  rmSync(SESSION_FILE, { force: true });
}

export async function sessionExists(): Promise<boolean> {
  try { await fs.access(SESSION_FILE); return true; } catch { return false; }
}
