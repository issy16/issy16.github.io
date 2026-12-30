-- Just enough of a Supabase project for the migrations and the checks in this folder to run in a plain Postgres.
-- Used only by run-local.sh, in a throwaway database. Never run it on a real project.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create role supabase_auth_admin nologin;   -- the role Supabase Auth uses to call hooks
create schema auth; create schema extensions; create schema cron;
grant usage on schema public, auth, extensions to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
create table auth.users (id uuid primary key, aud text, role text, email text);
create table auth.sessions (id uuid primary key, user_id uuid not null references auth.users (id) on delete cascade, created_at timestamptz, not_after timestamptz, oauth_client_id uuid);
alter table auth.sessions enable row level security;   -- as on the real project: people can't read it
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
create function cron.schedule(text, text, text) returns bigint language sql as $$ select 1::bigint $$;
create publication supabase_realtime;
