-- Currículo: a base (um documento por usuário), os certificados lidos da pasta do Drive e uma linha por vaga,
-- com a análise, a versão do currículo e a carta. Os arquivos continuam no Drive: aqui só ficam os dados.
create table if not exists public.curriculo_base (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  dados jsonb not null default '{}',
  pasta_id text check (pasta_id is null or pasta_id ~ '^[A-Za-z0-9_-]{10,100}$'), -- pasta dos certificados no Drive
  pasta_lida_em timestamptz,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.curriculo_certificados (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  drive_id text not null check (drive_id ~ '^[A-Za-z0-9_-]{10,100}$'),
  arquivo text not null,
  pasta text not null default '',
  mime text not null default '',
  modificado_em timestamptz,
  titulo text not null default '' check (length(titulo) <= 300),
  instituicao text not null default '' check (length(instituicao) <= 200),
  data date,
  horas numeric(7, 1) check (horas is null or horas between 0 and 20000),
  estado text not null default 'novo' check (estado in ('novo', 'conferir', 'certo', 'fora')), -- novo = arquivo ainda não lido
  sumiu boolean not null default false, -- não está mais na pasta
  criado_em timestamptz not null default now(),
  unique (user_id, drive_id)
);

create table if not exists public.curriculo_vagas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  cargo text not null default '' check (length(cargo) <= 200),
  empresa text not null default '' check (length(empresa) <= 200),
  link text check (link is null or (link like 'http%' and length(link) <= 2000)),
  texto text not null check (length(texto) between 1 and 20000),
  estado text not null default 'montando' check (estado in ('montando', 'enviada', 'entrevista', 'proposta', 'encerrada')),
  enviada_em date,
  analise jsonb,
  versao jsonb,
  criado_em timestamptz not null default now()
);
create index if not exists curriculo_vagas_user on public.curriculo_vagas (user_id, criado_em desc);

do $$ declare t text; begin
  foreach t in array array['curriculo_base', 'curriculo_certificados', 'curriculo_vagas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "dono" on public.%I', t);
    execute format('create policy "dono" on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;

notify pgrst, 'reload schema';
