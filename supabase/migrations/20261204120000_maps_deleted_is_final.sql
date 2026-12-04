-- Mindsea: a deleted map stays deleted.
-- Sync is newest-wins per map, so a device with an old live copy (a stale tab, another device whose clock runs ahead,
-- or an older cached version of the app that uploads without checking) could overwrite a deletion and bring the map back.
-- This trigger makes the server refuse that: once a row is deleted, no update can make it live again.
create or replace function public.maps_keep_deleted()
returns trigger
language plpgsql
as $$
begin
  if old.deleted and not coalesce(new.deleted, false) then
    new.deleted := true;
    new.name := old.name;
    new.data := old.data;
    new.updated_ms := old.updated_ms;
  end if;
  return new;
end;
$$;

drop trigger if exists maps_keep_deleted on public.maps;
create trigger maps_keep_deleted
  before update on public.maps
  for each row execute function public.maps_keep_deleted();
