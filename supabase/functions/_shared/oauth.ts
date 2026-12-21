// Tokens that Supabase's OAuth server issues to a connected AI app (the hosted MCP) carry a `client_id` claim.
// Functions that act on the whole account (delete it, spend AI, search) are only for the person's own sign-in, never such an app.
// Call this only after Supabase Auth has verified the token (getUser): the claim is read, not checked, here.
export function viaOAuthApp(token: string): boolean {
  try {
    const p = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(p + "=".repeat((4 - p.length % 4) % 4)));
    return typeof claims.client_id === "string" && claims.client_id !== "";
  } catch { return false; }
}
