-- Mindsea: how much an account can keep: 100 KB in a map, 30 maps. The same for the page and connected AI apps.
-- A map's size is its `data` written out as text (102,400 bytes). Every live map counts; deleted ones don't.
-- A map or account already over a limit keeps everything: a map can still be changed as long as it doesn't grow.
-- Error codes, read by mindsea/index.html (pushLoop) and mindsea-mcp/src/maps.ts: MS001 a map is too big, MS002 too many maps.
-- Apply only once the page that understands them is live: an older page takes a refusal for being offline and stops syncing.
-- Checks: supabase/tests/oauth-scope.sql (O22-O25). Safe to run more than once.
create or replace function public.maps_limits()
returns trigger
language plpgsql set search_path = ''
as $$
declare
  bytes int := pg_catalog.octet_length(new.data::text);
  was int;       -- the stored map's size; null if there is none
begin
  if tg_op = 'UPDATE' then
    if bytes > 102400 then was := pg_catalog.octet_length(old.data::text); end if;
  else
    -- one at a time per account, so several requests at once can't slip past the limit
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('mindsea_maps:' || new.user_id::text, 0));
    -- the page saves with an upsert, which arrives here first even when the map exists
    select pg_catalog.octet_length(m.data::text) into was from public.maps m where m.user_id = new.user_id and m.id = new.id;
    if not found and not new.deleted
       and (select count(*) from public.maps m where m.user_id = new.user_id and not m.deleted) >= 30 then
      raise exception 'an account holds up to 30 maps' using errcode = 'MS002';
    end if;
  end if;
  if bytes > 102400 and bytes > coalesce(was, 0) then
    raise exception 'a map holds up to 100 KB (this one is % bytes)', bytes using errcode = 'MS001';
  end if;
  return new;
end;
$$;
revoke all on function public.maps_limits() from public, anon, authenticated;

drop trigger if exists maps_limits on public.maps;
create trigger maps_limits before insert or update on public.maps
  for each row execute function public.maps_limits();
