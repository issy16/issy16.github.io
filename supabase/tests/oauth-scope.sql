-- Server checks for what a connected AI app's token may do (supabase/migrations/20261221120000_oauth_scope.sql and
-- 20261222120000_terms_check_for_apps.sql). An app token is an ordinary sign-in plus a client_id claim.
-- Run on the live project:  supabase db query --remote -f supabase/tests/oauth-scope.sql   (or paste into the SQL editor)
-- Everything runs in one block that always ends in an error, so nothing it does is kept: two throwaway accounts exist
-- only inside it. Read the result in the error message: one line per check, "pass" or "FAIL".
do $$
declare
  a constant uuid := '00000000-0000-4000-8000-0000000000c1';   -- has accepted the Terms
  b constant uuid := '00000000-0000-4000-8000-0000000000d2';   -- has not
  res text := '';
  n int;
  ok boolean;
  app  constant text := 'oauth-scope-test-app';
  as_app text;
  as_own text;
begin
  insert into auth.users (id, aud, role, email) values
    (a, 'authenticated', 'authenticated', 'scope-a@test.invalid'),
    (b, 'authenticated', 'authenticated', 'scope-b@test.invalid');
  as_own := json_build_object('sub', a, 'role', 'authenticated')::text;
  as_app := json_build_object('sub', a, 'role', 'authenticated', 'client_id', app)::text;

  -- account A accepts the current Terms with its own sign-in, as the page does
  perform set_config('request.jwt.claims', as_own, true);
  execute 'set local role authenticated';
  insert into public.policy_acceptances (document, version, action)
    select p.document, p.version, 'accepted' from public.legal_pending() p where p.document = 'terms';
  insert into public.maps (id, name, data) values ('scope-own', 'own', '{}');

  -- the same account through a connected app
  perform set_config('request.jwt.claims', as_app, true);
  ok := public.terms_accepted();
  res := res || E'\n' || format('O1 an app sees that the account accepted the Terms: %s', case when ok then 'pass' else 'FAIL' end);

  begin insert into public.maps (id, name, data) values ('scope-app', 'from app', '{}'); res := res || E'\n' || 'O2 an app can add a map: pass';
  exception when insufficient_privilege then res := res || E'\n' || 'O2 an app can add a map: FAIL'; end;

  begin update public.maps set name = 'changed by app', updated_ms = updated_ms + 1 where id = 'scope-own'; get diagnostics n = row_count;
    res := res || E'\n' || format('O3 an app can change a map: %s', case when n = 1 then 'pass' else 'FAIL' end);
  exception when insufficient_privilege then res := res || E'\n' || 'O3 an app can change a map: FAIL'; end;

  begin update public.maps set deleted = true where id = 'scope-own'; res := res || E'\n' || 'O4 an app cannot mark a map deleted: FAIL';
  exception when insufficient_privilege then res := res || E'\n' || 'O4 an app cannot mark a map deleted: pass'; end;

  begin insert into public.maps (id, name, data, deleted) values ('scope-app-del', 'x', '{}', true); res := res || E'\n' || 'O5 an app cannot add a map already deleted: FAIL';
  exception when insufficient_privilege then res := res || E'\n' || 'O5 an app cannot add a map already deleted: pass'; end;

  delete from public.maps where id in ('scope-own', 'scope-app'); get diagnostics n = row_count;
  res := res || E'\n' || format('O6 an app cannot delete maps: %s', case when n = 0 then 'pass' else 'FAIL' end);

  select count(*) into n from public.policy_acceptances;
  ok := n = 0 and (select count(*) from public.idea_embeddings) = 0 and (select count(*) from public.map_index) = 0;
  res := res || E'\n' || format('O7 an app reads no agreement records, search index or map index: %s', case when ok then 'pass' else 'FAIL' end);

  begin insert into public.policy_acceptances (document, version, action) values ('privacy', (select max(version) from public.legal_documents where document = 'privacy'), 'acknowledged');
    res := res || E'\n' || 'O8 an app cannot record an agreement: FAIL';
  exception when insufficient_privilege then res := res || E'\n' || 'O8 an app cannot record an agreement: pass'; end;

  -- account B has not accepted the Terms: its app can't write either
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated', 'client_id', app)::text, true);
  begin insert into public.maps (id, name, data) values ('scope-b', 'x', '{}'); res := res || E'\n' || 'O9 an app of an account that has not accepted the Terms cannot add maps: FAIL';
  exception when insufficient_privilege then res := res || E'\n' || 'O9 an app of an account that has not accepted the Terms cannot add maps: pass'; end;
  select count(*) into n from public.maps;
  res := res || E'\n' || format('O10 an app sees only its own account''s maps: %s', case when n = 0 then 'pass' else 'FAIL' end);

  -- the person's own sign-in is unaffected
  perform set_config('request.jwt.claims', as_own, true);
  select count(*) into n from public.policy_acceptances;
  ok := n >= 1 and public.terms_accepted();
  delete from public.maps where id = 'scope-app'; get diagnostics n = row_count;
  res := res || E'\n' || format('O11 own sign-in still reads its agreements and can delete a map: %s', case when ok and n = 1 then 'pass' else 'FAIL' end);

  execute 'reset role';
  raise exception E'oauth scope checks (rolled back):\n%', res;
end $$;
