-- Mindsea: the `maps` table, written down as it exists on the live project (checked 19 December 2026).
-- It was first made in the dashboard, so it had no migration; this one records it, so the two claims the
-- Privacy Policy rests on can be read here: each account sees only its own maps, and deleting the account deletes them.
-- Dated before the other migrations so a fresh project builds in order. Safe to run more than once: on the live
-- project it changes nothing.
create table if not exists public.maps (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,   -- deleting the account deletes its maps
  name text not null default '',
  data jsonb not null,
  updated_ms bigint not null default 0,      -- the page's clock: newest wins
  deleted boolean not null default false,    -- a deleted map keeps its row (id and time only) so other devices remove it too
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Only signed-in people, and only their own rows. Nothing for anon: the page's public key reads nothing.
alter table public.maps enable row level security;
drop policy if exists "read own maps" on public.maps;
create policy "read own maps" on public.maps for select to authenticated using (auth.uid() = user_id);
drop policy if exists "add own maps" on public.maps;
create policy "add own maps" on public.maps for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "change own maps" on public.maps;
create policy "change own maps" on public.maps for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "delete own maps" on public.maps;
create policy "delete own maps" on public.maps for delete to authenticated using (auth.uid() = user_id);

-- Live updates to other tabs and devices. Realtime applies the same row rules.
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'maps') then
    alter publication supabase_realtime add table public.maps;
  end if;
end $$;
