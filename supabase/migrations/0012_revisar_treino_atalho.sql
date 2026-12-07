-- Fase 9 (melhorias): revisar Pessoas, preferências do treino com IA e a última chamada do Atalho/Carteira.
alter table public.pessoas add column if not exists revisada boolean not null default false;
alter table public.preferencias add column if not exists treino jsonb not null default '{}';
alter table public.integracoes add column if not exists atalho_ultima jsonb;
