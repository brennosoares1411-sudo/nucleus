-- Fase 3: Casa (planta, rotinas, pendências), mercado e estoque, receitas e cardápio. Mesmo RLS da 0002.

-- Planta: cômodos são retângulos numa grade de 15 × 12 casas (cada casa ≈ 50 cm). Cômodo em L = dois retângulos com o mesmo nome.
create table public.comodos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  x int not null default 0 check (x >= 0),
  y int not null default 0 check (y >= 0),
  w int not null default 3 check (w >= 1),
  h int not null default 3 check (h >= 1),
  icone text not null default 'door-open',
  criado_em timestamptz not null default now()
);

-- Rotinas periódicas: o prazo conta da última vez feita (ultima + cada dias).
create table public.rotinas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  comodo_id uuid references public.comodos on delete set null,
  cada int not null check (cada between 1 and 730),
  ultima date,               -- null = nunca feita (conta como atrasada)
  criado_em timestamptz not null default now()
);

-- Cada vez que uma rotina foi feita (histórico).
create table public.rotina_feitas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  rotina_id uuid not null references public.rotinas on delete cascade,
  feita_em date not null,
  criado_em timestamptz not null default now()
);
create index on public.rotina_feitas (rotina_id, feita_em desc);

-- Pendências avulsas. "quem" é texto livre até Pessoas chegar (fase 6).
create table public.pendencias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  comodo_id uuid references public.comodos on delete set null,
  status text not null default 'afazer' check (status in ('afazer', 'aguardando', 'feito')),
  prazo date,
  quem text,
  obs text,
  feito_em date,
  criado_em timestamptz not null default now()
);

-- Estoque: quantidade e validade. estado: acabando/acabou manda para a lista do mercado.
create table public.estoque (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  quantidade numeric(10, 2) not null default 1 check (quantidade >= 0),
  unidade text not null default 'un',
  lugar text not null default 'armario' check (lugar in ('geladeira', 'congelador', 'armario')),
  validade date,
  estado text not null default 'ok' check (estado in ('ok', 'acabando', 'acabou')),
  lote boolean not null default false, -- comida feita em lote (porções)
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Lista de mercado única, por corredor.
create table public.mercado (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  quantidade text,
  corredor text not null default 'Mercearia',
  feito boolean not null default false,
  estoque_id uuid references public.estoque on delete set null,
  origem text,               -- "acabando no estoque", "Strogonoff, sexta"
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Receitas. Ingredientes [{nome, q, un}] e passos [{t, timer}] em JSON. Foto pequena (JPEG comprimido) em data URL.
create table public.receitas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  foto text,                 -- data URL (foto do aparelho, comprimida) ou link (site)
  tem_foto boolean generated always as (foto is not null) stored, -- a listagem não carrega a foto
  tempo int check (tempo > 0),
  porcoes int not null default 2 check (porcoes > 0),
  dificuldade text check (dificuldade in ('Fácil', 'Média', 'Difícil')),
  nota int check (nota between 1 and 5),
  observacoes text,
  colecao text,
  etiquetas text[] not null default '{}',
  favorita boolean not null default false,
  testar boolean not null default false,
  ingredientes jsonb not null default '[]',
  passos jsonb not null default '[]',
  fonte_url text,
  origem text not null default 'manual' check (origem in ('site', 'youtube', 'instagram', 'foto', 'texto', 'manual')),
  rascunho boolean not null default false, -- veio do Atalho e ainda não foi revisada
  cor text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Cardápio: um espaço por refeição e dia. tipo extra = refeição livre (nome e hora próprios).
create table public.refeicoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  data date not null,
  tipo text not null check (tipo in ('cafe', 'almoco', 'jantar', 'ceia', 'extra')),
  nome_extra text,
  hora_extra time,
  espaco text not null check (espaco in ('receita', 'sobra', 'delivery', 'fora')),
  receita_id uuid references public.receitas on delete set null,
  texto text,
  comeu boolean not null default false,
  preparo_id uuid,           -- lote de onde veio a sobra
  criado_em timestamptz not null default now()
);
create unique index on public.refeicoes (user_id, data, tipo) where tipo <> 'extra';
create index on public.refeicoes (user_id, data);

-- Histórico de "cozinhei" (e lotes).
create table public.preparos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  receita_id uuid references public.receitas on delete set null,
  data date not null,
  porcoes int not null check (porcoes > 0),
  criado_em timestamptz not null default now()
);

-- Escolhas da Casa: corredores, horários das refeições, memória de corredor por item, rotinas iniciais já criadas.
alter table public.preferencias add column casa jsonb not null default '{}';

do $$
declare t text;
begin
  foreach t in array array['comodos', 'rotinas', 'rotina_feitas', 'pendencias', 'estoque', 'mercado', 'receitas', 'refeicoes', 'preparos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;
