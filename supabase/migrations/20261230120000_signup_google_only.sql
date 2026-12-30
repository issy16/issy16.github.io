-- Mindsea: new accounts come only from Google. Supabase Auth's "Before User Created" hook calls this before it creates a user,
-- for every sign-up path: email + password, email magic link or code, phone, anonymous, invites, and every OAuth provider.
-- It reads only app_metadata.provider, which Supabase Auth sets itself; user_metadata comes from the person and is ignored.
-- Allowed: 'google'. Refused: everything else, and a missing provider (anonymous sign-ins have none).
-- Existing accounts still sign in as before, with any method that is turned on: this runs only when a user would be created.
-- Users made in the dashboard ("Create new user") or by auth.admin.createUser don't go through the hook (supabase/auth
-- internal/api/admin.go doesn't call it); "Invite user" does, and is refused.
-- A refusal is the documented error object (https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook): Auth answers
-- with its http_code and message (hookserrors.Check), so the client gets 403 "New accounts sign up with Google.".
-- Paths checked in supabase/auth master: /signup, /otp and /magiclink (MagicLink calls Signup) as 'email', SMS as 'phone', OAuth new accounts only.
-- Turn on after applying: Dashboard > Authentication > Hooks > Before User Created > Postgres > public.hook_signup_google_only.
-- Runbook: release/RUNBOOK.md. Checks: supabase/tests/reviewer-hook.sql. Safe to run more than once.
create or replace function public.hook_signup_google_only(event jsonb)
returns jsonb
language sql stable set search_path = ''
as $$
  select case
    when event -> 'user' -> 'app_metadata' ->> 'provider' = 'google' then '{}'::jsonb
    else jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'New accounts sign up with Google.'))
  end
$$;
revoke all on function public.hook_signup_google_only(jsonb) from public, anon, authenticated;
-- Supabase Auth reaches the function through schema public: without usage on it, every sign-up (Google too) fails with a 500.
-- As in Supabase's hook setup: https://supabase.com/docs/guides/auth/auth-hooks ("grant usage on schema public to supabase_auth_admin").
grant usage on schema public to supabase_auth_admin;
grant execute on function public.hook_signup_google_only(jsonb) to supabase_auth_admin;
