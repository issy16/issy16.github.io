-- Mindsea: try-out counts are kept for 90 days, then deleted.
-- tryout_usage holds counts and a daily visitor hash (no addresses, no map text). Once a day, rows older than 90 days
-- (Taiwan time, like the counting) are deleted by a pg_cron job. The Privacy Policy states this period.
-- Safe to run more than once: the function is replaced and the job, found by its name, is updated in place.
create extension if not exists pg_cron with schema pg_catalog;

create or replace function public.tryout_forget()
returns integer
language sql security definer set search_path = ''
as $$
  with gone as (
    delete from public.tryout_usage u
    where u.day < (now() at time zone 'Asia/Taipei')::date - 90
    returning 1
  )
  select count(*)::int from gone;
$$;
revoke execute on function public.tryout_forget() from public, anon, authenticated;

-- Every day at 03:15 Taiwan time (19:15 UTC).
select cron.schedule('mindsea-tryout-forget', '15 19 * * *', 'select public.tryout_forget()');
