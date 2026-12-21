-- Mindsea: what an AI app connected through OAuth (the hosted MCP) may touch.
-- Supabase OAuth tokens carry the same rights as the person's own sign-in, plus a `client_id` claim naming the app.
-- These RESTRICTIVE policies narrow such tokens to the maps table: read maps, add maps, change ideas in maps.
-- They can't delete or mark a map deleted (deleting maps stays in the app), and can't read or write anything else.
-- Ordinary sign-ins (no client_id) are unaffected. The Edge Functions `account`, `ai` and `search` refuse these tokens too.
-- Safe to run more than once.

create or replace function public.via_oauth_app()
returns boolean
language sql stable set search_path = ''
as $$ select coalesce(auth.jwt() ->> 'client_id', '') <> '' $$;
grant execute on function public.via_oauth_app() to authenticated;

-- maps: no deleting, no marking deleted
drop policy if exists "oauth apps never delete maps" on public.maps;
create policy "oauth apps never delete maps" on public.maps as restrictive for delete to authenticated
  using (not public.via_oauth_app());
drop policy if exists "oauth apps never mark maps deleted" on public.maps;
create policy "oauth apps never mark maps deleted" on public.maps as restrictive for update to authenticated
  using (true) with check (not public.via_oauth_app() or deleted = false);
drop policy if exists "oauth apps add only live maps" on public.maps;
create policy "oauth apps add only live maps" on public.maps as restrictive for insert to authenticated
  with check (not public.via_oauth_app() or deleted = false);

-- everything else people can reach: off limits to OAuth apps
drop policy if exists "no oauth apps" on public.idea_embeddings;
create policy "no oauth apps" on public.idea_embeddings as restrictive for all to authenticated
  using (not public.via_oauth_app()) with check (not public.via_oauth_app());
drop policy if exists "no oauth apps" on public.map_index;
create policy "no oauth apps" on public.map_index as restrictive for all to authenticated
  using (not public.via_oauth_app()) with check (not public.via_oauth_app());
drop policy if exists "no oauth apps" on public.policy_acceptances;
create policy "no oauth apps" on public.policy_acceptances as restrictive for all to authenticated
  using (not public.via_oauth_app()) with check (not public.via_oauth_app());
