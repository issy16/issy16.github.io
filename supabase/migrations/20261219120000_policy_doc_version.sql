-- Mindsea: the Privacy Policy has a version number ("0.0.1") as well as an effective date.
-- `version` stays the document's effective date; `doc_version` is the number shown on the page.
-- Rows written before this have no number (null): they refer to the dated, un-numbered text they were given, and are left as they are.
-- Additive and safe to run more than once. Run it before publishing a page that sends doc_version.
alter table public.policy_acceptances add column if not exists doc_version text;
alter table public.policy_acceptances drop constraint if exists policy_acceptances_doc_version_format;
alter table public.policy_acceptances add constraint policy_acceptances_doc_version_format
  check (doc_version is null or doc_version ~ '^[0-9]+\.[0-9]+\.[0-9]+$');
grant insert (doc_version) on public.policy_acceptances to authenticated;
