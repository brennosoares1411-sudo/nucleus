-- Fase 1: relógio de 1 minuto. O Supabase chama /api/cron/minuto a cada minuto (lembretes na hora
-- e sincronização do Google a cada 10 min). O cron da Vercel Hobby só roda 1x por dia.
--
-- ANTES de rodar este arquivo, guarde o CRON_SECRET (o mesmo da Vercel) no Vault, digitando você mesmo
-- no SQL Editor (nunca no repositório):
--   select vault.create_secret('COLE_AQUI_O_CRON_SECRET', 'cron_secret');

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule('nucleus-minuto', '* * * * *', $$
  select net.http_post(
    url := 'https://nucleus-sv1r.vercel.app/api/cron/minuto',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
$$);

-- Histórico do pg_cron cresce 1440 linhas por dia: limpa o que tiver mais de 2 dias, todo dia às 4h.
select cron.schedule('nucleus-limpa-cron', '0 7 * * *', $$
  delete from cron.job_run_details where end_time < now() - interval '2 days';
$$);
