-- Server checks for what a connected AI app's token may do (supabase/migrations/20261221120000_oauth_scope.sql and
-- 20261222120000_terms_check_for_apps.sql, 20261223120000_oauth_session_live.sql). An app token is an ordinary sign-in
-- plus a client_id claim, and works only while its session exists (Disconnect deletes the session).
-- Offline, in a throwaway database:  supabase/tests/run-local.sh
-- Run on the live project:  supabase db query --remote -f supabase/tests/oauth-scope.sql   (or paste into the SQL editor)
-- Everything runs in one block that always ends in an error, so nothing it does is kept: two throwaway accounts exist
-- only inside it. Read the result in the error message: one line per check, "pass" or "FAIL".
do $$
declare
  a constant uuid := '00000000-0000-4000-8000-0000000000c1';   -- has accepted the Terms
  b constant uuid := '00000000-0000-4000-8000-0000000000d2';   -- has not
  res text := '';
  n int;
  m int;
  ok boolean;
  big jsonb;
  bigger jsonb;
  who text;
  app  constant text := 'oauth-scope-test-app';
  sa   constant uuid := '00000000-0000-4000-8000-0000000000e1';   -- the app's session for account A
  sa2  constant uuid := '00000000-0000-4000-8000-0000000000e2';   -- a second app's session for account A
  sb   constant uuid := '00000000-0000-4000-8000-0000000000f1';   -- the app's session for account B
  good constant jsonb := '{"map":{"root":"r","nodes":{"r":{"id":"r","text":"x","kids":[]}},"links":[]}}';
  as_app2 text;
  as_app_b text;
  as_app text;
  as_own text;
begin
  insert into auth.users (id, aud, role, email) values
    (a, 'authenticated', 'authenticated', 'scope-a@test.invalid'),
    (b, 'authenticated', 'authenticated', 'scope-b@test.invalid');
  insert into auth.sessions (id, user_id, created_at) values (sa, a, now()), (sa2, a, now()), (sb, b, now());
  insert into public.maps (id, user_id, name, data) values ('scope-b-map', b, 'B''s map', good);
  as_own := json_build_object('sub', a, 'role', 'authenticated')::text;
  as_app := json_build_object('sub', a, 'role', 'authenticated', 'client_id', app, 'session_id', sa)::text;
  as_app2 := json_build_object('sub', a, 'role', 'authenticated', 'client_id', app || '-2', 'session_id', sa2)::text;
  as_app_b := json_build_object('sub', b, 'role', 'authenticated', 'client_id', app, 'session_id', sb)::text;

  -- account A accepts the current Terms with its own sign-in, as the page does
  perform set_config('request.jwt.claims', as_own, true);
  execute 'set local role authenticated';
  insert into public.policy_acceptances (document, version, action)
    select p.document, p.version, 'accepted' from public.legal_pending() p where p.document = 'terms';
  insert into public.maps (id, name, data) values ('scope-own', 'own', good);

  -- the same account through a connected app
  perform set_config('request.jwt.claims', as_app, true);
  ok := public.terms_accepted();
  res := res || E'\n' || format('O1 an app sees that the account accepted the Terms: %s', case when ok then 'pass' else 'FAIL' end);

  begin insert into public.maps (id, name, data) values ('scope-app', 'from app', good); res := res || E'\n' || 'O2 an app can add a map: pass';
  exception when insufficient_privilege then res := res || E'\n' || 'O2 an app can add a map: FAIL'; end;

  begin update public.maps set name = 'changed by app', updated_ms = updated_ms + 1 where id = 'scope-own'; get diagnostics n = row_count;
    res := res || E'\n' || format('O3 an app can change a map: %s', case when n = 1 then 'pass' else 'FAIL' end);
  exception when insufficient_privilege then res := res || E'\n' || 'O3 an app can change a map: FAIL'; end;

  begin update public.maps set deleted = true where id = 'scope-own'; res := res || E'\n' || 'O4 an app cannot mark a map deleted: FAIL';
  exception when insufficient_privilege then res := res || E'\n' || 'O4 an app cannot mark a map deleted: pass'; end;

  begin insert into public.maps (id, name, data, deleted) values ('scope-app-del', 'x', good, true); res := res || E'\n' || 'O5 an app cannot add a map already deleted: FAIL';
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
  perform set_config('request.jwt.claims', as_app_b, true);
  begin insert into public.maps (id, name, data) values ('scope-b', 'x', good); res := res || E'\n' || 'O9 an app of an account that has not accepted the Terms cannot add maps: FAIL';
  exception when insufficient_privilege then res := res || E'\n' || 'O9 an app of an account that has not accepted the Terms cannot add maps: pass'; end;
  select count(*) into n from public.maps where user_id <> b;
  res := res || E'\n' || format('O10 an app sees only its own account''s maps: %s', case when n = 0 and (select count(*) from public.maps) = 1 then 'pass' else 'FAIL' end);

  -- account A's app against account B's maps, asking for them by name
  perform set_config('request.jwt.claims', as_app, true);
  select count(*) into n from public.maps where id = 'scope-b-map' or user_id = b;
  res := res || E'\n' || format('O12 an app cannot read another account''s map: %s', case when n = 0 then 'pass' else 'FAIL' end);
  update public.maps set name = 'taken' where user_id = b; get diagnostics n = row_count;
  res := res || E'\n' || format('O13 an app cannot change another account''s map: %s', case when n = 0 then 'pass' else 'FAIL' end);
  begin insert into public.maps (id, user_id, name, data) values ('scope-x', b, 'x', good); res := res || E'\n' || 'O14 an app cannot add a map to another account: FAIL';
  exception when insufficient_privilege then res := res || E'\n' || 'O14 an app cannot add a map to another account: pass'; end;
  begin update public.maps set user_id = b where id = 'scope-own'; res := res || E'\n' || 'O15 an app cannot move a map to another account: FAIL';
  exception when insufficient_privilege then res := res || E'\n' || 'O15 an app cannot move a map to another account: pass'; end;

  -- the maps list: ideas counted in the database, only on the account's own maps
  select count(*), coalesce(sum(public.idea_count(mp)), 0) into n, m from public.maps mp;
  ok := n = 2 and m = 2 and public.idea_count(row('x', a, 'x', '{"map":{"nodes":[]}}'::jsonb, 0, false, now(), now())::public.maps) = 0;
  res := res || E'\n' || format('O21 an app gets the idea count of its own account''s maps, and 0 for a broken one: %s', case when ok then 'pass' else 'FAIL' end);

  -- limits, the same for apps and the page: 100 KB in a map, 30 maps in the account
  big := jsonb_set(good, '{map,nodes,r,text}', to_jsonb(repeat('x', 102400 - octet_length(good::text) + 1)));   -- exactly 102,400 bytes
  bigger := jsonb_set(big, '{map,nodes,r,text}', to_jsonb((big #>> '{map,nodes,r,text}') || 'x'));
  ok := octet_length(big::text) = 102400;
  foreach who in array array[as_app, as_own] loop
    perform set_config('request.jwt.claims', who, true);
    begin update public.maps set data = big where id = 'scope-own'; exception when others then ok := false; end;
    begin update public.maps set data = bigger where id = 'scope-own'; ok := false; exception when sqlstate 'MS001' then null; end;
    begin insert into public.maps (id, name, data) values ('scope-big', 'x', bigger); ok := false; exception when sqlstate 'MS001' then null; end;
    begin insert into public.maps (id, name, data) values ('scope-own', 'x', bigger) on conflict (user_id, id) do update set data = excluded.data; ok := false; exception when sqlstate 'MS001' then null; end;
    update public.maps set data = good where id = 'scope-own';
  end loop;
  res := res || E'\n' || format('O22 a map holds 100 KB, not a byte more, for an app and for the page: %s', case when ok then 'pass' else 'FAIL' end);

  -- a map from before the limit
  execute 'reset role'; alter table public.maps disable trigger maps_limits;
  update public.maps set data = jsonb_set(bigger, '{map,nodes,r,text}', to_jsonb((bigger #>> '{map,nodes,r,text}') || 'xx')) where id = 'scope-own';
  alter table public.maps enable trigger maps_limits; execute 'set local role authenticated';
  begin
    update public.maps set name = 'renamed' where id = 'scope-own';
    insert into public.maps (id, name, data) values ('scope-own', 'x', bigger) on conflict (user_id, id) do update set data = excluded.data;
    ok := true;
  exception when others then ok := false; end;
  res := res || E'\n' || format('O23 a map already over can be renamed and made smaller: %s', case when ok then 'pass' else 'FAIL' end);
  update public.maps set data = good where id = 'scope-own';

  perform set_config('request.jwt.claims', as_app, true);
  begin insert into public.maps (id, name, data) select 'scope-n' || i, 'x', good from generate_series(1, 28) i; ok := (select count(*) from public.maps) = 30; exception when others then ok := false; end;
  foreach who in array array[as_app, as_own] loop
    perform set_config('request.jwt.claims', who, true);
    begin insert into public.maps (id, name, data) values ('scope-n31', 'x', good); ok := false; exception when sqlstate 'MS002' then null; end;
    begin insert into public.maps (id, name, data) values ('scope-n1', 'again', good) on conflict (user_id, id) do update set name = excluded.name; exception when others then ok := false; end;
  end loop;
  res := res || E'\n' || format('O24 an account holds 30 maps, not 31, for an app and for the page; the ones there still save: %s', case when ok then 'pass' else 'FAIL' end);

  begin   -- the page: a deletion goes up even when full, for a map there or one that never was, and makes room
    insert into public.maps (id, name, data, deleted) values ('scope-gone', '', '{}', true);
    insert into public.maps (id, name, data, deleted) values ('scope-n1', '', '{}', true) on conflict (user_id, id) do update set data = excluded.data, deleted = true;
    insert into public.maps (id, name, data) values ('scope-n32', 'x', good); ok := true;
  exception when others then ok := false; end;
  res := res || E'\n' || format('O25 a deletion is never refused, and makes room for a new map: %s', case when ok then 'pass' else 'FAIL' end);
  delete from public.maps where id like 'scope-n%' or id = 'scope-gone';
  perform set_config('request.jwt.claims', as_app, true);

  -- emptying a map is deleting it by another name
  ok := true;
  begin update public.maps set data = '{}' where id = 'scope-own'; ok := false; exception when insufficient_privilege then null; end;
  begin update public.maps set data = '{"map":{"root":"r","nodes":{}}}' where id = 'scope-own'; ok := false; exception when insufficient_privilege then null; end;
  begin insert into public.maps (id, name, data) values ('scope-empty', 'x', '{}'); ok := false; exception when insufficient_privilege then null; end;
  res := res || E'\n' || format('O16 an app cannot save a map without its center idea: %s', case when ok then 'pass' else 'FAIL' end);

  -- Disconnect: Supabase Auth deletes the app's session; the token itself stays valid until it expires
  execute 'reset role'; delete from auth.sessions where id = sa; execute 'set local role authenticated';
  select count(*) into n from public.maps;
  res := res || E'\n' || format('O17 after Disconnect, the old token reads no maps: %s', case when n = 0 then 'pass' else 'FAIL' end);
  update public.maps set name = 'late' where id = 'scope-own'; get diagnostics n = row_count;
  ok := n = 0;
  begin insert into public.maps (id, name, data) values ('scope-late', 'x', good); ok := false; exception when insufficient_privilege then null; end;
  res := res || E'\n' || format('O18 after Disconnect, the old token changes and adds no maps: %s', case when ok then 'pass' else 'FAIL' end);
  perform set_config('request.jwt.claims', as_app2, true);
  select count(*) into n from public.maps;
  update public.maps set name = 'by app 2' where id = 'scope-own'; get diagnostics m = row_count;
  res := res || E'\n' || format('O19 another connected app still works: %s', case when n = 2 and m = 1 then 'pass' else 'FAIL' end);

  -- a session that isn't this account's, has run out, or isn't named
  ok := true;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'client_id', app, 'session_id', sb)::text, true);
  ok := ok and (select count(*) from public.maps) = 0;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'client_id', app)::text, true);
  ok := ok and (select count(*) from public.maps) = 0;
  execute 'reset role'; update auth.sessions set not_after = now() - interval '1 minute' where id = sa2; execute 'set local role authenticated';
  perform set_config('request.jwt.claims', as_app2, true);
  ok := ok and (select count(*) from public.maps) = 0;
  res := res || E'\n' || format('O20 no access with someone else''s, a missing or a run-out session: %s', case when ok then 'pass' else 'FAIL' end);

  -- the person's own sign-in is unaffected
  perform set_config('request.jwt.claims', as_own, true);
  select count(*) into n from public.policy_acceptances;
  ok := n >= 1 and public.terms_accepted();
  delete from public.maps where id = 'scope-app'; get diagnostics n = row_count;
  res := res || E'\n' || format('O11 own sign-in still reads its agreements and can delete a map: %s', case when ok and n = 1 then 'pass' else 'FAIL' end);

  execute 'reset role';
  raise exception E'oauth scope checks (rolled back):\n%', res;
end $$;
