-- Mindsea: publish Privacy Policy 0.0.2 (effective 2026-12-21), the hosted Mindsea connector.
-- acknowledge: it changes what is collected (connection records) and who receives map content (AI apps people connect),
-- so signed-in people are shown the summary once. Terms are unchanged, so nobody is asked to accept anything.
-- Apply together with deploying mindsea/privacy/ and PRIVACY in mindsea/index.html (same number and date).
-- Safe to run more than once.
insert into public.legal_documents (document, version, label, update_action, summary) values
  ('privacy', '2026-12-21', '0.0.2', 'acknowledge',
   'The Mindsea connector now runs on our servers, so any account can connect an AI app such as Claude. The Policy says what a connected app can do, what we keep about it, and how to disconnect it in the Account menu.')
on conflict (document, version) do nothing;
