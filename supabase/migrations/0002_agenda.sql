-- Fase 1: Agenda e Tarefas. Mesmo modelo de RLS da 0001 (dono lê/cria/altera/apaga).

-- Listas de tarefas (cor opcional)
create table public.listas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null,
  cor text not null default '#5b8cff',
  criado_em timestamptz not null default now()
);

-- Tarefas: vivem no Nucleus. data/hora no fuso de São Paulo. Só vão ao Google se no_google.
create table public.tarefas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  titulo text not null check (length(trim(titulo)) > 0),
  data date,
  hora time,
  prazo date,
  importante boolean not null default false,
  repeticao text,            -- RRULE sem prefixo; ao concluir, nasce a próxima
  lembrete_min int,          -- minutos antes; null = sem lembrete
  notas text,
  anexo_url text,
  vinculo text,              -- pessoa ou lugar, em texto até Pessoas e Lugares chegarem
  lista_id uuid references public.listas on delete set null,
  concluida_em timestamptz,
  proxima_id uuid,           -- ocorrência criada ao concluir (some se a tarefa for reaberta)
  no_google boolean not null default false,
  google_agenda_id text,
  google_evento_id text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (hora is null or data is not null)
);
create index on public.tarefas (user_id, data);

-- Agendas do Google ligáveis (só a conta pessoal)
create table public.agendas (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  google_id text not null,
  nome text not null,
  cor text not null,
  ligada boolean not null default true,
  principal boolean not null default false,
  pode_editar boolean not null default false,
  primary key (user_id, google_id)
);

-- Espelho dos eventos do Google (uma linha por ocorrência; recorrências já vêm expandidas)
create table public.eventos (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  agenda_id text not null,
  google_id text not null,
  serie_id text,             -- recurringEventId
  titulo text not null default '(sem título)',
  inicio timestamptz,        -- eventos com hora
  fim timestamptz,
  dia_inicio date,           -- eventos de dia inteiro (fim exclusivo, como no Google)
  dia_fim date,
  local text,
  descricao text,
  meet_url text,
  cor text,                  -- cor própria do evento, se houver
  organizador text,
  minha_resposta text,       -- needsAction, accepted, tentative, declined (só quando sou convidado)
  convidados jsonb,
  lembrete_min int,
  link text,
  sincronizado_em timestamptz not null default now(),
  primary key (user_id, agenda_id, google_id),
  foreign key (user_id, agenda_id) references public.agendas (user_id, google_id) on delete cascade
);
create index on public.eventos (user_id, inicio);
create index on public.eventos (user_id, dia_inicio);

-- Pessoas: só nome e aniversário por enquanto (camada de aniversários). O módulo Pessoas amplia esta mesma tabela.
create table public.pessoas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null,
  aniversario date,          -- ano 1900 = ano desconhecido
  criado_em timestamptz not null default now()
);

-- Inscrições de notificação (Web Push) por aparelho
create table public.push_inscricoes (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  p256dh text not null,
  auth text not null,
  aparelho text,
  criado_em timestamptz not null default now()
);

-- Avisos já enviados (evita repetir). Só o servidor usa.
create table public.avisos_enviados (
  user_id uuid not null references auth.users on delete cascade,
  chave text not null,
  enviado_em timestamptz not null default now(),
  primary key (user_id, chave)
);

-- Preferências da agenda e das notificações
alter table public.preferencias
  add column camadas jsonb not null default '{"aniversarios": true}',
  add column avisos jsonb not null default '{"compromissos": true, "tarefas": true}';

-- Integrações: escopos concedidos, última sincronização, chave do Atalho (só o hash)
alter table public.integracoes
  add column google_escopos text,
  add column agenda_sincronizada_em timestamptz,
  add column agenda_erro text,
  add column atalho_chave_hash text;

-- RLS
do $$
declare t text;
begin
  foreach t in array array['listas', 'tarefas', 'agendas', 'eventos', 'pessoas', 'push_inscricoes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;
alter table public.avisos_enviados enable row level security; -- sem políticas: só o servidor
grant select, insert, update, delete on public.avisos_enviados to service_role;
