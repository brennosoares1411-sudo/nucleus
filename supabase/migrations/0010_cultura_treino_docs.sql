-- Fase 7: Cultura (filmes e séries, música, livros), Treino (espelho do Hevy, só leitura) e Documentos.
-- Fotos (citações, capas à mão) vão para o bucket "mundo" já existente. A chave do Hevy e do TMDB ficam só nas variáveis do servidor.

alter table public.integracoes add column spotify_refresh_token text, add column spotify_em timestamptz;

-- Filmes e séries ---------------------------------------------------------------------------------
create table public.titulos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  tmdb_id int,                                  -- vazio = cadastrado à mão
  tipo text not null check (tipo in ('filme', 'serie')),
  titulo text not null check (length(trim(titulo)) > 0),
  ano int,
  poster text,                                  -- caminho do TMDB (/abc.jpg)
  foto text,                                    -- capa escolhida à mão (bucket mundo)
  no_drive boolean not null default false,
  estado text not null default 'quero' check (estado in ('quero', 'vendo', 'vi', 'aband')),
  nota int check (nota between 1 and 5),
  comentario text,
  streaming text,
  temporada int, episodio int,                  -- onde parei (séries)
  proximo_ep date, proximo_ep_info text,        -- próximo episódio no ar (TMDB, conferido todo dia)
  visto_em date,
  indicou_id uuid references public.pessoas on delete set null,
  indicado_para uuid[] not null default '{}',
  criado_em timestamptz not null default now(),
  unique (user_id, tmdb_id, tipo)
);

-- Música ------------------------------------------------------------------------------------------
create table public.albuns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  spotify_id text,
  titulo text not null check (length(trim(titulo)) > 0),
  artista text not null default '',
  ano int,
  capa text,                                    -- URL da capa (Spotify)
  servico text not null default 'spotify' check (servico in ('spotify', 'ytmusic')),
  link text,
  estado text not null default 'ouvir' check (estado in ('ouvir', 'ouvindo', 'ouvi')),
  ouvido_em date,                               -- dia em que passou para "ouvindo" ou "ouvi" (vai para o Diário)
  nota int check (nota between 1 and 5),
  indicou_id uuid references public.pessoas on delete set null,
  indicado_para uuid[] not null default '{}',
  criado_em timestamptz not null default now(),
  unique (user_id, spotify_id)
);
create table public.faixas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  spotify_id text,
  titulo text not null check (length(trim(titulo)) > 0),
  artista text not null default '',
  capa text,
  servico text not null default 'spotify' check (servico in ('spotify', 'ytmusic')),
  link text,
  indicou_id uuid references public.pessoas on delete set null,
  criado_em timestamptz not null default now(),
  unique (user_id, spotify_id)
);

-- Livros ------------------------------------------------------------------------------------------
create table public.livros (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  isbn text,
  titulo text not null check (length(trim(titulo)) > 0),
  autor text not null default '',
  capa text,                                    -- URL (Open Library / Google Books)
  foto text,                                    -- capa escolhida à mão (bucket mundo)
  no_drive boolean not null default false,
  paginas int check (paginas > 0),
  estado text not null default 'quero' check (estado in ('quero', 'lendo', 'lido', 'aband')),
  pagina_atual int check (pagina_atual >= 0),
  nota int check (nota between 1 and 5),
  formato text not null default 'fisico' check (formato in ('fisico', 'digital')),
  terminado_em date,
  indicou_id uuid references public.pessoas on delete set null,
  indicado_para uuid[] not null default '{}',
  criado_em timestamptz not null default now()
);
create table public.citacoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  livro_id uuid not null references public.livros on delete cascade,
  texto text not null default '',
  pagina int,
  foto text,
  no_drive boolean not null default false,
  criado_em timestamptz not null default now()
);

-- Treino: espelho do Hevy (o app só lê do Hevy; nunca escreve nele) --------------------------------
create table public.hevy_exercicios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  template_id text not null,
  nome text not null,
  tipo text,
  musculo text,                                 -- grupo principal, como o Hevy escreve (chest, lats...)
  secundarios text[] not null default '{}',
  unique (user_id, template_id)
);
create table public.treinos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  hevy_id text not null,
  titulo text not null,
  inicio timestamptz not null,
  fim timestamptz,
  atualizado_em timestamptz,
  unique (user_id, hevy_id)
);
create index on public.treinos (user_id, inicio);
create table public.series_treino (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  treino_id uuid not null references public.treinos on delete cascade,
  template_id text,
  exercicio text not null,
  ordem int not null default 0,                 -- posição do exercício no treino
  serie int not null default 0,
  tipo text not null default 'normal',          -- normal, warmup, dropset, failure
  peso_kg numeric(7, 2),
  reps int,
  dist_m numeric(10, 2),
  seg int
);
create index on public.series_treino (user_id, exercicio);
create index on public.series_treino (treino_id);
-- Estado da sincronização (última conferência dos eventos do Hevy).
alter table public.preferencias add column hevy_sync timestamptz;

-- Documentos --------------------------------------------------------------------------------------
create table public.documentos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  categoria text not null default 'Identidade',
  numero text,
  vence_em date,                                -- vazio = não vence
  avisos int[] not null default '{60,30,7}',    -- dias antes
  carteira boolean not null default false,      -- aparece como cartão na Carteira
  cor text,
  arquivo_id text,                              -- arquivo no Drive (criado pelo app)
  arquivo_link text,                            -- ou um link colado à mão
  arquivo_nome text,
  notas text,
  criado_em timestamptz not null default now()
);
create index on public.documentos (user_id, vence_em);

do $$
declare t text;
begin
  foreach t in array array['titulos', 'albuns', 'faixas', 'livros', 'citacoes', 'hevy_exercicios', 'treinos', 'series_treino', 'documentos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;
