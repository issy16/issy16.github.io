-- Mindsea: how many ideas a map has, counted in the database.
-- The hosted MCP's list_maps used to load every map in full just to count its ideas, which spends the project's egress.
-- PostgREST offers this as a field of maps (select=id,name,idea_count); it is left out of select=*, so the app is unaffected.
-- It works only on a row the caller could already read, and runs with the caller's rights. Safe to run more than once.
-- Apply before deploying the mcp function that asks for it. Checks: supabase/tests/oauth-scope.sql (O21).
create or replace function public.idea_count(m public.maps)
returns integer
language sql stable set search_path = ''
as $$
  select case when jsonb_typeof(m.data #> '{map,nodes}') = 'object'
              then (select count(*)::int from jsonb_object_keys(m.data #> '{map,nodes}')) else 0 end
$$;
revoke all on function public.idea_count(public.maps) from public, anon;
grant execute on function public.idea_count(public.maps) to authenticated;
