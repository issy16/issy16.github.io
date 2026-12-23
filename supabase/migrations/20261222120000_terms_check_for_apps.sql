-- Mindsea: connected AI apps (the hosted MCP) could not create or change any map.
-- Map writes require terms_accepted(), which ran as the caller and read policy_acceptances; the OAuth rules
-- (20261221120000_oauth_scope.sql) hide that table from app tokens, so for an app every account looked like it had
-- never accepted the Terms, and every insert and update was refused.
-- Now terms_accepted() runs with the owner's rights, still only for the caller (auth.uid() inside legal_pending()).
-- It answers yes or no and nothing else, so apps still can't read the agreement records themselves.
-- Checks: supabase/tests/oauth-scope.sql. Safe to run more than once.
create or replace function public.terms_accepted()
returns boolean
language sql stable security definer set search_path = ''
as $$ select not exists (select 1 from public.legal_pending() p where p.update_action = 'accept') $$;
revoke all on function public.terms_accepted() from public, anon;
grant execute on function public.terms_accepted() to authenticated;
