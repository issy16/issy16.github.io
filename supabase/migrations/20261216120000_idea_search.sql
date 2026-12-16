-- Mindsea: search ideas by meaning.
-- Each idea's text and its path ("AI agents > Memory > Vector store") is turned into a vector by the `search` Edge Function
-- and kept in idea_embeddings. map_index remembers which version of a map was last done, so any map with no record or an
-- older one is "stale": the first run embeds every existing map, and later runs only pick up what changed.
-- Safe to run more than once.
create extension if not exists vector with schema extensions;

create table if not exists public.idea_embeddings (
  user_id uuid not null default auth.uid(),
  map_id text not null,
  idea_id text not null,
  content text not null,
  content_hash text not null,             -- covers the model too, so a new model embeds everything again
  embedding extensions.vector(1024) not null,
  primary key (user_id, map_id, idea_id),
  foreign key (user_id, map_id) references public.maps (user_id, id) on delete cascade
);

create table if not exists public.map_index (
  user_id uuid not null default auth.uid(),
  map_id text not null,
  updated_ms bigint not null,
  model text not null,
  primary key (user_id, map_id),
  foreign key (user_id, map_id) references public.maps (user_id, id) on delete cascade
);

alter table public.idea_embeddings enable row level security;
alter table public.map_index enable row level security;
drop policy if exists "own idea embeddings" on public.idea_embeddings;
create policy "own idea embeddings" on public.idea_embeddings for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "own map index" on public.map_index;
create policy "own map index" on public.map_index for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.idea_embeddings, public.map_index from anon;
grant select, insert, update, delete on public.idea_embeddings, public.map_index to authenticated;

-- A deleted map keeps its row (so no device brings it back), but not the copies of its ideas.
create or replace function public.maps_drop_embeddings()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.idea_embeddings where user_id = new.user_id and map_id = new.id;
  delete from public.map_index where user_id = new.user_id and map_id = new.id;
  return null;
end;
$$;
drop trigger if exists maps_drop_embeddings on public.maps;
create trigger maps_drop_embeddings
  after update on public.maps
  for each row when (new.deleted) execute function public.maps_drop_embeddings();

-- Live maps that still need embedding, oldest change first. `total` counts all of them, not just the ones returned.
create or replace function public.stale_maps(p_model text, p_limit int default 3)
returns table (id text, updated_ms bigint, map jsonb, total bigint)
language sql stable set search_path = ''
as $$
  select m.id, m.updated_ms, m.data -> 'map', count(*) over ()
  from public.maps m
  left join public.map_index x on x.user_id = m.user_id and x.map_id = m.id
  where m.user_id = (select auth.uid()) and not m.deleted
    and (x.map_id is null or x.updated_ms <> m.updated_ms or x.model <> p_model)
  order by m.updated_ms, m.id
  limit least(greatest(p_limit, 1), 20);
$$;

-- Saves one batch, but only while the map is live and still the version that was read; otherwise saves nothing and returns false.
-- The row lock makes a deletion wait for this, so a slow job can't put a deleted map's text back.
-- The last batch passes p_keep (every idea id in the map): ideas not in it are removed and the map is marked done.
create or replace function public.save_idea_embeddings(p_map text, p_updated_ms bigint, p_model text, p_rows jsonb, p_keep text[] default null)
returns boolean
language plpgsql set search_path = ''
as $$
declare me uuid := auth.uid();
begin
  perform 1 from public.maps m
    where m.user_id = me and m.id = p_map and not m.deleted and m.updated_ms = p_updated_ms
    for share;
  if not found then return false; end if;

  insert into public.idea_embeddings as e (user_id, map_id, idea_id, content, content_hash, embedding)
  select me, p_map, r ->> 'idea_id', r ->> 'content', r ->> 'content_hash', (r -> 'embedding')::text::extensions.vector
  from jsonb_array_elements(p_rows) r
  on conflict (user_id, map_id, idea_id) do update
    set content = excluded.content, content_hash = excluded.content_hash, embedding = excluded.embedding;

  if p_keep is not null then
    delete from public.idea_embeddings e where e.user_id = me and e.map_id = p_map and e.idea_id <> all (p_keep);
    insert into public.map_index as x (user_id, map_id, updated_ms, model) values (me, p_map, p_updated_ms, p_model)
    on conflict (user_id, map_id) do update set updated_ms = excluded.updated_ms, model = excluded.model;
  end if;
  return true;
end;
$$;

-- The closest ideas in the caller's live maps. Checks every vector: exact, and fast enough for one person's ideas.
create or replace function public.match_ideas(p_query extensions.vector, p_limit int default 10)
returns table (map_id text, idea_id text, content text, score double precision)
language sql stable set search_path = ''
as $$
  select e.map_id, e.idea_id, e.content, 1 - (e.embedding operator(extensions.<=>) p_query)
  from public.idea_embeddings e
  join public.maps m on m.user_id = e.user_id and m.id = e.map_id and not m.deleted
  where e.user_id = (select auth.uid())
  order by e.embedding operator(extensions.<=>) p_query
  limit least(greatest(p_limit, 1), 50);
$$;

revoke execute on function public.maps_drop_embeddings() from public, anon, authenticated;
revoke execute on function public.stale_maps(text, int) from public, anon;
revoke execute on function public.save_idea_embeddings(text, bigint, text, jsonb, text[]) from public, anon;
revoke execute on function public.match_ideas(extensions.vector, int) from public, anon;
grant execute on function public.stale_maps(text, int) to authenticated;
grant execute on function public.save_idea_embeddings(text, bigint, text, jsonb, text[]) to authenticated;
grant execute on function public.match_ideas(extensions.vector, int) to authenticated;
