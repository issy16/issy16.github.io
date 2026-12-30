-- Server checks for the sign-up hook (supabase/migrations/20261230120000_signup_google_only.sql): only Google makes new accounts.
-- The events have the shape Supabase Auth sends (https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook);
-- app_metadata.provider is set by Supabase Auth: 'email' for password, magic-link and code sign-ups, 'phone' for SMS,
-- none for anonymous (supabase/auth internal/api/signup.go, ToUserModel).
-- Offline:  supabase/tests/run-local.sh      Live (nothing is created or kept):  supabase db query --remote -f supabase/tests/reviewer-hook.sql
-- (live, the SQL editor's role must be allowed to `set role supabase_auth_admin`; if not, that is the error you get, and nothing ran)
-- Ends in an error that carries the results, one line per check, "pass" or "FAIL".
do $$
declare
  res text := '';
  out jsonb;
  ev jsonb;
  ok boolean;
  name text;
  want_ok boolean;
  cases constant jsonb := jsonb_build_array(
    jsonb_build_array('H1 a Google sign-up is allowed', true,
      '{"provider":"google","providers":["google"]}', '{"iss":"https://accounts.google.com","full_name":"Test"}'),
    jsonb_build_array('H2 an email + password sign-up is refused', false,
      '{"provider":"email","providers":["email"]}', '{}'),
    jsonb_build_array('H3 email with a forged user_metadata.provider = google is refused', false,
      '{"provider":"email","providers":["email"]}', '{"provider":"google","providers":["google"]}'),
    jsonb_build_array('H4 a magic-link / email-code sign-up is refused', false,
      '{"provider":"email","providers":["email"]}', '{"email_redirect_to":"https://mindsea.issy16.com/"}'),
    jsonb_build_array('H5 a phone sign-up is refused', false,
      '{"provider":"phone","providers":["phone"]}', '{}'),
    jsonb_build_array('H6 a missing provider (anonymous) is refused', false,
      '{}', '{}'),
    jsonb_build_array('H7 another OAuth provider (github) is refused', false,
      '{"provider":"github","providers":["github"]}', '{}'),
    jsonb_build_array('H8 a provider that only looks like google is refused', false,
      '{"provider":"Google","providers":["Google"]}', '{}'));
  c jsonb;
begin
  execute 'set local role supabase_auth_admin';
  for c in select * from jsonb_array_elements(cases) loop
    name := c ->> 0; want_ok := (c ->> 1)::boolean;
    ev := jsonb_build_object(
      'metadata', jsonb_build_object('uuid', '8b34dcdd-9df1-4c10-850a-b3277c653040', 'time', '2026-12-30T12:00:00Z', 'name', 'before-user-created', 'ip_address', '127.0.0.1'),
      'user', jsonb_build_object('id', 'ff7fc9ae-3b1b-4642-9241-64adb9848a03', 'aud', 'authenticated', 'role', '', 'email', 'hook-test@test.invalid', 'phone', '',
        'app_metadata', (c ->> 2)::jsonb, 'user_metadata', (c ->> 3)::jsonb, 'identities', '[]'::jsonb,
        'created_at', '0001-01-01T00:00:00Z', 'updated_at', '0001-01-01T00:00:00Z', 'is_anonymous', (c ->> 2)::jsonb = '{}'::jsonb));
    out := public.hook_signup_google_only(ev);
    ok := case when want_ok then out = '{}'::jsonb
               else (out -> 'error' ->> 'http_code')::int = 403 and coalesce(out -> 'error' ->> 'message', '') <> '' end;
    res := res || E'\n' || format('%s: %s', name, case when ok then 'pass' else 'FAIL' end);
  end loop;
  execute 'reset role';

  -- only Supabase Auth may call it: not the Data API's roles
  for name in select unnest(array['anon', 'authenticated']) loop
    ok := not has_function_privilege(name, 'public.hook_signup_google_only(jsonb)', 'execute');
    res := res || E'\n' || format('H9 %s can''t call the hook: %s', name, case when ok then 'pass' else 'FAIL' end);
  end loop;
  ok := has_function_privilege('supabase_auth_admin', 'public.hook_signup_google_only(jsonb)', 'execute');
  res := res || E'\n' || format('H10 supabase_auth_admin can call the hook: %s', case when ok then 'pass' else 'FAIL' end);
  ok := has_schema_privilege('supabase_auth_admin', 'public', 'usage');
  res := res || E'\n' || format('H11 supabase_auth_admin can use schema public: %s', case when ok then 'pass' else 'FAIL' end);

  raise exception E'reviewer hook checks (rolled back):\n%', res;
end $$;
