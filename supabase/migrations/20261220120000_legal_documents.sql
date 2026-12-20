-- Mindsea: published versions of the Terms of Service and the Privacy Policy, and what each update asks of people.
-- Each document has its own versions. A version is the date on its page (what policy_acceptances.version records);
-- the Privacy Policy also shows a number (label). Every published version is kept, including minor ones.
--   accept       Terms only: signed-in people must accept it before they can upload changes to their maps again.
--   acknowledge  Privacy Policy only: people are told and asked to acknowledge it. That is not consent to any processing;
--                features that need consent ask for it themselves (the AI and Search notices).
--   none         An editorial change: nobody is asked again.
-- To publish: insert a row here and deploy the page with the same date, together.
-- Safe to run more than once.

create table if not exists public.legal_documents (
  document text not null check (document in ('terms', 'privacy')),
  version date not null,                                                   -- the effective date on the page
  label text check (label is null or label ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),   -- the number on the page, if it has one
  update_action text not null check (update_action in ('accept', 'acknowledge', 'none')),
  summary text not null default '',                                        -- what changed, in a sentence or two, shown in the dialog
  published_at timestamptz not null default now(),
  primary key (document, version),
  check (update_action <> 'accept' or document = 'terms'),
  check (update_action <> 'acknowledge' or document = 'privacy')
);

alter table public.legal_documents enable row level security;
drop policy if exists "anyone reads published versions" on public.legal_documents;
create policy "anyone reads published versions" on public.legal_documents for select to anon, authenticated using (true);
revoke all on public.legal_documents from public, anon, authenticated;
grant select on public.legal_documents to anon, authenticated;   -- no writes from the page: versions are published here only

insert into public.legal_documents (document, version, label, update_action, summary, published_at) values
  ('terms',   '2026-12-18', null,    'accept',      'The first Terms of Service.', '2026-12-18T00:00:00+08'),
  ('terms',   '2026-12-20', null,    'none',        'The date changed; the text did not.', '2026-12-20T00:00:00+08'),
  ('privacy', '2026-12-18', null,    'acknowledge', 'The first Privacy Policy.', '2026-12-18T00:00:00+08'),
  ('privacy', '2026-12-20', '0.0.1', 'acknowledge', 'Rewritten in full. It now names each AI provider, including that Voyage AI (MongoDB) may use text sent to Search to train its models; try-out records are deleted after 90 days; and you can delete your account in the app.', '2026-12-20T00:00:00+08')
on conflict (document, version) do nothing;

-- Every agreement refers to a published version. Earlier rows already do (2026-12-18 and 2026-12-20).
alter table public.policy_acceptances drop constraint if exists policy_acceptances_published_version;
alter table public.policy_acceptances add constraint policy_acceptances_published_version
  foreign key (document, version) references public.legal_documents (document, version);

-- What the signed-in person still has to do: one row per document, or none. `version` and `label` are the newest
-- version (what to record); `update_action` and `summary` come from the newest version that asks for something.
-- Runs as the caller, so it sees only their own agreements.
create or replace function public.legal_pending()
returns table (document text, version date, label text, update_action text, summary text)
language sql stable security invoker set search_path = ''
as $$
  with latest as (
    select distinct on (d.document) d.document, d.version, d.label
    from public.legal_documents d order by d.document, d.version desc
  ), need as (
    select distinct on (d.document) d.document, d.version, d.update_action, d.summary
    from public.legal_documents d where d.update_action <> 'none' order by d.document, d.version desc
  )
  select l.document, l.version, l.label, n.update_action, n.summary
  from latest l join need n on n.document = l.document
  where auth.uid() is not null
    and not exists (select 1 from public.policy_acceptances a
                    where a.user_id = auth.uid() and a.document = l.document and a.version >= n.version)
$$;
revoke all on function public.legal_pending() from public, anon;
grant execute on function public.legal_pending() to authenticated;

create or replace function public.terms_accepted()
returns boolean
language sql stable security invoker set search_path = ''
as $$ select not exists (select 1 from public.legal_pending() p where p.update_action = 'accept') $$;
revoke all on function public.terms_accepted() from public, anon;
grant execute on function public.terms_accepted() to authenticated;

-- The server-side check: until the current Terms are accepted, maps can be read, saved as a file and deleted,
-- but not added to or changed. Nothing is deleted or altered when someone declines.
drop policy if exists "add own maps" on public.maps;
create policy "add own maps" on public.maps for insert to authenticated
  with check (auth.uid() = user_id and (select public.terms_accepted()));
drop policy if exists "change own maps" on public.maps;
create policy "change own maps" on public.maps for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id and (select public.terms_accepted()));
