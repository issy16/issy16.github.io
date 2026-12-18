-- Mindsea: try-out links, so people without an account can try AI Expand and Search a few times a day.
-- Only the `tryout` Edge Function (service_role) can use these; the page's public key can't read or change them.
-- Make a link in the SQL editor:   select create_tryout_link('Company name');   -> https://mindsea.issy16.com/?try=<code>  (links made before the move, on issy16.github.io/mindsea, forward there with the code)
-- Switch one off:                  update tryout_links set enabled = false where label = 'Company name';
-- See who used what:               select * from tryout_report;
-- Safe to run more than once.
create table if not exists public.tryout_links (
  code text primary key,
  label text not null,
  enabled boolean not null default true,
  expand_per_day int not null default 25 check (expand_per_day >= 0),
  search_per_day int not null default 50 check (search_per_day >= 0),
  created_at timestamptz not null default now()
);

-- Counts only: no map text, no questions, no addresses. `visitor` is a keyed hash that changes every day.
create table if not exists public.tryout_usage (
  day date not null,
  code text not null references public.tryout_links (code) on delete cascade,
  visitor text not null,
  kind text not null check (kind in ('expand', 'search')),
  n int not null default 0 check (n >= 0),
  primary key (day, code, visitor, kind)
);

alter table public.tryout_links enable row level security;   -- no policies: nobody but service_role and the project owner
alter table public.tryout_usage enable row level security;
revoke all on public.tryout_links, public.tryout_usage from public, anon, authenticated;
grant select on public.tryout_links to service_role;

-- Counts one use if every limit allows it. Returns 'ok', or why not: 'link_off', 'visitor_limit', 'link_limit', 'day_limit'.
-- One at a time (the lock), so many requests at once can't slip past a limit.
create or replace function public.tryout_take(p_code text, p_visitor text, p_kind text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Taipei')::date;
  per_visitor int := case p_kind when 'expand' then 5 when 'search' then 10 end;
  per_day int := case p_kind when 'expand' then 50 when 'search' then 100 end;
  per_link int;
  by_visitor int; by_link int; by_all int;
begin
  if per_visitor is null or coalesce(p_visitor, '') = '' then raise exception 'bad tryout_take call'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('mindsea_tryout'));

  select case p_kind when 'expand' then l.expand_per_day else l.search_per_day end into per_link
  from public.tryout_links l where l.code = p_code and l.enabled;
  if not found then return 'link_off'; end if;

  select coalesce(sum(u.n) filter (where u.visitor = p_visitor), 0),   -- across links: a second link isn't a second helping
         coalesce(sum(u.n) filter (where u.code = p_code), 0),
         coalesce(sum(u.n), 0)
  into by_visitor, by_link, by_all
  from public.tryout_usage u where u.day = today and u.kind = p_kind;
  if by_visitor >= per_visitor then return 'visitor_limit'; end if;
  if by_link >= per_link then return 'link_limit'; end if;
  if by_all >= per_day then return 'day_limit'; end if;

  insert into public.tryout_usage as u (day, code, visitor, kind, n) values (today, p_code, p_visitor, p_kind, 1)
  on conflict (day, code, visitor, kind) do update set n = u.n + 1;
  return 'ok';
end;
$$;

-- Claude or Voyage failed: that use doesn't count.
create or replace function public.tryout_give_back(p_code text, p_visitor text, p_kind text)
returns void
language sql security definer set search_path = ''
as $$
  update public.tryout_usage u set n = u.n - 1
  where u.day = (now() at time zone 'Asia/Taipei')::date and u.code = p_code and u.visitor = p_visitor and u.kind = p_kind and u.n > 0;
$$;

create or replace function public.create_tryout_link(p_label text)
returns text
language sql set search_path = ''
as $$
  insert into public.tryout_links (code, label)
  values (pg_catalog.left(pg_catalog.replace(pg_catalog.gen_random_uuid()::text || pg_catalog.gen_random_uuid()::text, '-', ''), 20), p_label)
  returning code;
$$;

create or replace view public.tryout_report with (security_invoker = true) as
  select u.day, l.label, l.enabled,
         count(distinct u.visitor) filter (where u.n > 0) as visitors,
         coalesce(sum(u.n) filter (where u.kind = 'expand'), 0) as expands,
         coalesce(sum(u.n) filter (where u.kind = 'search'), 0) as searches
  from public.tryout_usage u join public.tryout_links l on l.code = u.code
  group by u.day, l.code, l.label, l.enabled
  order by u.day desc, l.label;

revoke all on public.tryout_report from public, anon, authenticated;
revoke execute on function public.tryout_take(text, text, text) from public, anon, authenticated;
revoke execute on function public.tryout_give_back(text, text, text) from public, anon, authenticated;
revoke execute on function public.create_tryout_link(text) from public, anon, authenticated;
grant execute on function public.tryout_take(text, text, text) to service_role;
grant execute on function public.tryout_give_back(text, text, text) to service_role;
