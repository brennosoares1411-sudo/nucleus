-- M2 Estúdio · S1: projetos, músicas (a mesa), checklist das etapas e anexos por link.
-- Etapas (índice): 0 Ideia, 1 Composição, 2 Beat/Arranjo, 3 Gravação, 4 Mix, 5 Master, 6 Pronta.
-- A lista-modelo do checklist fica em preferencias.estudio (vale para todas as músicas);
-- estudio_checklist guarda só o que foi marcado nos itens do modelo e os itens extras de cada música.

create table public.estudio_projetos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (char_length(nome) between 1 and 80),
  cor text not null default '#ff4fb0' check (cor ~ '^#[0-9a-fA-F]{6}$'),
  ordem int not null default 0,
  criado_em timestamptz not null default now()
);

create table public.estudio_musicas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  projeto_id uuid references public.estudio_projetos on delete set null,
  ordem int not null default 0,
  titulo text not null check (char_length(titulo) between 1 and 120),
  tom text check (tom is null or char_length(tom) <= 6),
  bpm numeric(5, 1) check (bpm is null or bpm between 20 and 300),
  sem_tempo boolean not null default false,
  etapa smallint not null default 0 check (etapa between 0 and 6),
  puladas smallint[] not null default '{}',
  mexida_em timestamptz not null default now(),
  criada_em timestamptz not null default now()
);
create index estudio_musicas_projeto on public.estudio_musicas (projeto_id);

create table public.estudio_checklist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  musica_id uuid not null references public.estudio_musicas on delete cascade,
  etapa smallint not null check (etapa between 0 and 6),
  texto text not null check (char_length(texto) between 1 and 200),
  feito boolean not null default false,
  do_modelo boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (musica_id, etapa, texto)
);

create table public.estudio_anexos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  musica_id uuid not null references public.estudio_musicas on delete cascade,
  etapa smallint check (etapa is null or etapa between 0 and 6),
  nome text not null check (char_length(nome) between 1 and 120),
  url text not null check (url ~ '^https?://' and char_length(url) <= 2000),
  criado_em timestamptz not null default now()
);
create index estudio_checklist_musica on public.estudio_checklist (musica_id);
create index estudio_anexos_musica on public.estudio_anexos (musica_id);

alter table public.preferencias add column if not exists estudio jsonb not null default '{}';

do $$ declare t text; begin foreach t in array array['estudio_projetos', 'estudio_musicas', 'estudio_checklist', 'estudio_anexos'] loop
  execute format('alter table public.%I enable row level security', t);
  execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
  execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
  execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
end loop; end $$;
