-- Server checks for Terms and Privacy versions (supabase/migrations/20261220120000_legal_documents.sql).
-- Run on a project that has the migration:  supabase db query --remote -f supabase/tests/legal.sql   (or paste into the SQL editor)
-- Everything runs in one block that always ends in an error, so nothing it does is kept: two throwaway accounts and a
-- test version exist only inside it. Read the result in the error message: one line per check, "pass" or "FAIL".
do $$
declare
  a constant uuid := '00000000-0000-4000-8000-0000000000a1';
  b constant uuid := '00000000-0000-4000-8000-0000000000b2';
  res text := '';
  n int;
  procedure_ok boolean;
begin
  insert into auth.users (id, aud, role, email) values
    (a, 'authenticated', 'authenticated', 'legal-a@test.invalid'),
    (b, 'authenticated', 'authenticated', 'legal-b@test.invalid');
  insert into public.legal_documents (document, version, update_action, summary) values ('terms', '2099-01-01', 'accept', 'test');

  -- as account A, signed in
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  select count(*) into n from public.legal_pending();
  res := res || E'\n' || format('L1 new account: Terms to accept and Privacy to acknowledge (%s rows): %s', n,
    case when n = 2 and exists (select 1 from public.legal_pending() where document = 'terms' and update_action = 'accept' and version = '2099-01-01')
         and exists (select 1 from public.legal_pending() where document = 'privacy' and update_action = 'acknowledge') then 'pass' else 'FAIL' end);

  begin insert into public.maps (id, name, data) values ('legal-test', 'x', '{}'); res := res || E'\n' || 'L2 map write before accepting is refused: FAIL';
  exception when insufficient_privilege then res := res || E'\n' || 'L2 map write before accepting is refused: pass'; end;

  insert into public.policy_acceptances (document, version, doc_version, action)   -- the newest Privacy Policy, whichever it is
    select 'privacy', d.version, d.label, 'acknowledged' from public.legal_documents d where d.document = 'privacy' order by d.version desc limit 1;
  begin insert into public.maps (id, name, data) values ('legal-test', 'x', '{}'); res := res || E'\n' || 'L3 acknowledging the Privacy Policy does not unlock map writes: FAIL';
  exception when insufficient_privilege then res := res || E'\n' || 'L3 acknowledging the Privacy Policy does not unlock map writes: pass'; end;

  begin insert into public.policy_acceptances (document, version, action) values ('terms', '2098-05-05', 'accepted'); res := res || E'\n' || 'L4 accepting a version that was never published is refused: FAIL';
  exception when foreign_key_violation then res := res || E'\n' || 'L4 accepting a version that was never published is refused: pass'; end;

  begin insert into public.policy_acceptances (user_id, document, version, action) values (b, 'terms', '2099-01-01', 'accepted'); res := res || E'\n' || 'L5 accepting for another account is refused: FAIL';
  exception when insufficient_privilege then res := res || E'\n' || 'L5 accepting for another account is refused: pass'; end;

  begin insert into public.policy_acceptances (document, version, action, accepted_at) values ('terms', '2099-01-01', 'accepted', '2000-01-01'); res := res || E'\n' || 'L6 choosing the time of acceptance is refused: FAIL';
  exception when insufficient_privilege then res := res || E'\n' || 'L6 choosing the time of acceptance is refused: pass'; end;

  begin insert into public.policy_acceptances (document, version, action) values ('terms', '2099-01-01', 'acknowledged'); res := res || E'\n' || 'L7 Terms can only be accepted, not acknowledged: FAIL';
  exception when check_violation then res := res || E'\n' || 'L7 Terms can only be accepted, not acknowledged: pass'; end;

  insert into public.policy_acceptances (document, version, action) values ('terms', '2099-01-01', 'accepted');
  select count(*) into n from public.legal_pending();
  procedure_ok := (select user_id = a and accepted_at > now() - interval '1 minute' from public.policy_acceptances where document = 'terms' and version = '2099-01-01');
  res := res || E'\n' || format('L8 after accepting: nothing pending, row has this account and the server''s time: %s', case when n = 0 and procedure_ok then 'pass' else 'FAIL' end);

  begin insert into public.maps (id, name, data) values ('legal-test', 'x', '{}'); res := res || E'\n' || 'L9 map write after accepting is allowed: pass';
  exception when insufficient_privilege then res := res || E'\n' || 'L9 map write after accepting is allowed: FAIL'; end;

  begin update public.policy_acceptances set version = '2026-12-18' where document = 'terms'; get diagnostics n = row_count; res := res || E'\n' || format('L10 changing an acceptance is refused: %s', case when n = 0 then 'pass' else 'FAIL' end);
  exception when insufficient_privilege then res := res || E'\n' || 'L10 changing an acceptance is refused: pass'; end;

  begin delete from public.policy_acceptances; get diagnostics n = row_count; res := res || E'\n' || format('L11 removing an acceptance is refused: %s', case when n = 0 then 'pass' else 'FAIL' end);
  exception when insufficient_privilege then res := res || E'\n' || 'L11 removing an acceptance is refused: pass'; end;

  begin insert into public.legal_documents (document, version, update_action) values ('terms', '2099-03-03', 'none'); res := res || E'\n' || 'L12 publishing a version from the page is refused: FAIL';
  exception when insufficient_privilege then res := res || E'\n' || 'L12 publishing a version from the page is refused: pass'; end;

  -- account B sees only its own state
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.policy_acceptances;
  res := res || E'\n' || format('L13 another account sees none of these acceptances, and still has both pending: %s',
    case when n = 0 and (select count(*) from public.legal_pending()) = 2 then 'pass' else 'FAIL' end);

  -- a minor version asks nobody again
  execute 'reset role';
  insert into public.legal_documents (document, version, update_action) values ('terms', '2099-02-01', 'none');
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.legal_pending();
  res := res || E'\n' || format('L14 a minor version after the accepted one: still nothing pending: %s', case when n = 0 then 'pass' else 'FAIL' end);

  -- not signed in
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  execute 'set local role anon';
  select count(*) into n from public.legal_documents;
  res := res || E'\n' || format('L15 published versions are readable before signing in: %s', case when n >= 4 then 'pass' else 'FAIL' end);
  begin perform public.legal_pending(); res := res || E'\n' || 'L16 the pending check needs a sign-in: FAIL';
  exception when insufficient_privilege then res := res || E'\n' || 'L16 the pending check needs a sign-in: pass'; end;
  begin insert into public.maps (id, user_id, name, data) values ('legal-test2', a, 'x', '{}'); res := res || E'\n' || 'L17 map write without a sign-in is refused: FAIL';
  exception when insufficient_privilege then res := res || E'\n' || 'L17 map write without a sign-in is refused: pass'; end;

  execute 'reset role';
  raise exception E'legal checks (rolled back):\n%', res;
end $$;
