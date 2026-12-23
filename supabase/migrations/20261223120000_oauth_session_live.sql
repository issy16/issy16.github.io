-- Mindsea: disconnecting an AI app ends its access to maps at once, everywhere.
-- Disconnect (Supabase's revokeGrant) deletes the app's row in auth.sessions, and the hosted MCP notices because it asks
-- Supabase Auth on every request. The database didn't: a token already issued stays valid until it expires (an hour by
-- default), so an app calling the database directly could go on reading and changing maps for that long.
-- Now an app's token works on maps only while its own session exists.
-- Also: an app can't save a map without its center idea, which would empty the map while "not deleting" it.
-- Ordinary sign-ins (no client_id) are unaffected. Checks: supabase/tests/oauth-scope.sql. Safe to run more than once.

-- Runs with the owner's rights because people can't read auth.sessions; it answers only about the caller's own token.
create or replace function public.oauth_session_live()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from auth.sessions s
                 where s.id = nullif(auth.jwt() ->> 'session_id', '')::uuid and s.user_id = auth.uid()
                   and (s.not_after is null or s.not_after > now()))
$$;
revoke all on function public.oauth_session_live() from public, anon;
grant execute on function public.oauth_session_live() to authenticated;

drop policy if exists "oauth apps only while connected" on public.maps;
create policy "oauth apps only while connected" on public.maps as restrictive for all to authenticated
  using ((select not public.via_oauth_app() or public.oauth_session_live()))
  with check ((select not public.via_oauth_app() or public.oauth_session_live()));

drop policy if exists "oauth apps add only whole maps" on public.maps;
create policy "oauth apps add only whole maps" on public.maps as restrictive for insert to authenticated
  with check (not public.via_oauth_app() or jsonb_typeof(data #> array['map', 'nodes', data #>> '{map,root}']) = 'object');
drop policy if exists "oauth apps save only whole maps" on public.maps;
create policy "oauth apps save only whole maps" on public.maps as restrictive for update to authenticated
  using (true) with check (not public.via_oauth_app() or jsonb_typeof(data #> array['map', 'nodes', data #>> '{map,root}']) = 'object');
