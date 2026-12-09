-- Schedule the daily maintenance job with Supabase Cron (pg_cron).
-- 12:00 UTC = 07:00 America/Bogota.

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    execute 'create extension if not exists pg_cron';

    if exists (select 1 from cron.job where jobname = 'luzverde-daily-maintenance') then
      perform cron.unschedule('luzverde-daily-maintenance');
    end if;

    perform cron.schedule(
      'luzverde-daily-maintenance',
      '0 12 * * *',
      'select public.run_daily_maintenance();'
    );
  else
    raise notice 'pg_cron is not available; schedule run_daily_maintenance() manually.';
  end if;
exception when others then
  raise notice 'Could not schedule LuzVerde maintenance job: %', sqlerrm;
end;
$$;
