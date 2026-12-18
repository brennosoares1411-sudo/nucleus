-- Estudos (M1), fase E7: banco de questões por curso, simulados e as respostas (para o mapa de erros e o "refazer").
-- Questão do Gemini nasce rascunho (rascunho = true) e só entra em simulado depois de aprovada.

create table if not exists public.estudos_questoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  curso_id uuid not null references public.estudos_cursos on delete cascade,
  aula_id uuid references public.estudos_aulas on delete set null,
  tema text check (length(tema) <= 200),
  tipo text not null check (tipo in ('multipla', 'vf', 'numerica', 'aberta', 'ensaio')),
  enunciado text not null check (length(trim(enunciado)) > 0 and length(enunciado) <= 10000),
  opcoes jsonb not null default '[]' check (jsonb_typeof(opcoes) = 'array'),
  resposta text check (length(resposta) <= 5000),
  tolerancia double precision check (tolerancia >= 0),
  explicacao text check (length(explicacao) <= 5000),
  origem text not null default 'voce' check (origem in ('voce', 'gemini', 'trilhas')),
  rascunho boolean not null default false,
  criado_em timestamptz not null default now()
);
create index if not exists estudos_questoes_curso on public.estudos_questoes (curso_id);

create table if not exists public.estudos_simulados (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  curso_id uuid not null references public.estudos_cursos on delete cascade,
  titulo text not null check (length(titulo) between 1 and 200),
  questoes uuid[] not null check (cardinality(questoes) between 1 and 200),
  tempo_min int check (tempo_min between 1 and 600),
  iniciado_em timestamptz not null default now(),
  terminado_em timestamptz,
  segundos int check (segundos >= 0),
  certas int not null default 0,
  total int not null default 0
);
create index if not exists estudos_simulados_curso on public.estudos_simulados (curso_id, iniciado_em desc);

create table if not exists public.estudos_respostas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  simulado_id uuid not null references public.estudos_simulados on delete cascade,
  questao_id uuid not null references public.estudos_questoes on delete cascade,
  resposta text not null default '' check (length(resposta) <= 20000),
  certa boolean,
  unique (simulado_id, questao_id)
);

do $$
declare t text;
begin
  foreach t in array array['estudos_questoes', 'estudos_simulados', 'estudos_respostas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;
