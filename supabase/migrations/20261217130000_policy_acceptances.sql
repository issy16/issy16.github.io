-- Mindsea: which version of the Terms or Privacy Policy an account accepted, and when.
-- The version is the document's date ("2026-12-20"). The page adds a row; the time is always the server's.
-- People can read and add their own rows, never change or remove them. Deleting the account removes them.
-- Safe to run more than once.
create table if not exists public.policy_acceptances (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  document text not null check (document in ('terms', 'privacy')),
  version date not null,
  action text not null check (action in ('accepted', 'acknowledged')),   -- Terms are accepted; a privacy policy is only acknowledged
  accepted_at timestamptz not null default now(),
  primary key (user_id, document, version),
  check ((document = 'terms') = (action = 'accepted'))
);

alter table public.policy_acceptances enable row level security;
drop policy if exists "read own acceptances" on public.policy_acceptances;
create policy "read own acceptances" on public.policy_acceptances for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "add own acceptances" on public.policy_acceptances;
create policy "add own acceptances" on public.policy_acceptances for insert to authenticated
  with check ((select auth.uid()) = user_id);

revoke all on public.policy_acceptances from public, anon, authenticated;
grant select on public.policy_acceptances to authenticated;
grant insert (document, version, action) on public.policy_acceptances to authenticated;   -- not user_id or accepted_at: the server fills those in
