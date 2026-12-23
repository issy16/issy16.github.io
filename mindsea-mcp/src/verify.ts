// Is this bearer token a connected app's, and is its session still there? Asked of Supabase Auth on every request, so
// disconnecting the app ends its access at once. Web-standard fetch only: runs in the Edge Function (Deno) and in Node tests.
import { clientIdOf, type Caller } from './http.ts';

export interface VerifyOptions { /** e.g. https://<ref>.supabase.co/auth/v1 */ authServer: string; apiKey: string; fetch?: typeof fetch; timeoutMs?: number }

/**
 * The person and app a token belongs to, or null if Supabase Auth refuses it (expired, altered), or 'disconnected' if the
 * token is genuine but its session is gone: refreshing it can't work either, the person has to connect the app again.
 * Throws if Auth couldn't answer: that says nothing about the token, and the client should keep it and try again.
 * /oauth/userinfo is the endpoint meant for app tokens; Supabase plans to refuse them on /user (what getUser() calls).
 */
export async function verifyAppToken(token: string, o: VerifyOptions): Promise<Caller | 'disconnected' | null> {
  const res = await (o.fetch || fetch)(`${o.authServer}/oauth/userinfo`, {
    headers: { Authorization: `Bearer ${token}`, apikey: o.apiKey }, signal: AbortSignal.timeout(o.timeoutMs ?? 8000),
  });
  if (res.status === 400 || res.status === 401 || res.status === 403) {
    const why = await res.json().catch(() => null);
    return why?.error_code === 'session_not_found' ? 'disconnected' : null;
  }
  if (!res.ok) { await res.body?.cancel(); throw new Error(`Supabase Auth answered ${res.status}`); }
  const { sub } = await res.json();
  if (typeof sub !== 'string' || !sub) throw new Error('Supabase Auth answered without a user');
  return { userId: sub, clientId: clientIdOf(token) };
}
