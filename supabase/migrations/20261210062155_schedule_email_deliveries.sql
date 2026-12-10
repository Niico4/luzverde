-- ============================================================
-- 1. Enable required extensions
-- ============================================================

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create extension if not exists supabase_vault with schema vault;


-- ============================================================
-- 2. Schedule pending email deliveries
-- ============================================================

select cron.schedule(
  'luzverde-email-deliveries',
  '*/5 * * * *',
  $job$
    select net.http_post(
      url := rtrim(app.decrypted_secret, '/')
        || '/api/cron/deliveries',

      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || secret.decrypted_secret
      ),

      body := '{}'::jsonb,

      timeout_milliseconds := 250000
    )
    from vault.decrypted_secrets as app
    cross join vault.decrypted_secrets as secret
    where app.name = 'luzverde_app_url'
      and secret.name = 'luzverde_cron_secret'
      and nullif(btrim(app.decrypted_secret), '') is not null
      and nullif(btrim(secret.decrypted_secret), '') is not null
      and exists (
        select 1
        from public.notification_deliveries as d
        where d.channel = 'email'
          and not d.finished
          and d.available_at <= now()
      );
  $job$
);