-- Mindsea: publish Privacy Policy 0.0.3 (effective 2026-12-23): Mindsea is only at mindsea.issy16.com, so GitHub no longer hosts it.
-- acknowledge: section 11 promises a review when the parties that receive information change, and GitHub is no longer one.
-- Terms are unchanged, so nobody is asked to accept anything.
-- Apply together with deploying mindsea/privacy/ and PRIVACY in mindsea/index.html (same number and date).
-- Safe to run more than once.
insert into public.legal_documents (document, version, label, update_action, summary) values
  ('privacy', '2026-12-23', '0.0.3', 'acknowledge',
   'Mindsea is now only at mindsea.issy16.com. GitHub no longer hosts it, so it no longer receives your IP address when you open Mindsea.')
on conflict (document, version) do nothing;
