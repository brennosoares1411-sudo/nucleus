-- M82 Mural (dentro do Estúdio): paredes livres e itens (imagem, frase, cor, link). Imagens no bucket "mundo"
-- (pasta do usuário, já protegido pelo RLS do Storage). Sem IA.
create table public.mural_paredes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (char_length(nome) between 1 and 60),
  ordem int not null default 0,
  musica_id uuid references public.estudio_musicas on delete set null,
  projeto_id uuid references public.estudio_projetos on delete set null,
  criada_em timestamptz not null default now()
);

create table public.mural_itens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  parede_id uuid references public.mural_paredes on delete set null, -- null = "Sem parede"
  tipo text not null check (tipo in ('imagem', 'frase', 'cor', 'link')),
  texto text check (texto is null or char_length(texto) <= 2000),
  autor text check (autor is null or char_length(autor) <= 120),
  cor text check (cor is null or cor ~ '^#[0-9a-fA-F]{6}$'),
  url text check (url is null or (url like 'http%' and char_length(url) <= 2000)),
  titulo text check (titulo is null or char_length(titulo) <= 300),
  imagem text check (imagem is null or char_length(imagem) <= 200),
  paleta text[] not null default '{}' check (cardinality(paleta) <= 5),
  x numeric(6, 1) not null default 40 check (x between 0 and 4000),
  y numeric(6, 1) not null default 40 check (y between 0 and 4000),
  giro numeric(4, 1) not null default 0 check (giro between -45 and 45),
  largura int not null default 240 check (largura between 80 and 900),
  z int not null default 0,
  origem text check (origem is null or origem in ('livros', 'filmes', 'atalho')),
  origem_id uuid,
  no_drive boolean not null default false, -- a imagem já foi copiada ao Drive (backup, subpasta "mural")
  criado_em timestamptz not null default now()
);
create index mural_itens_parede on public.mural_itens (user_id, parede_id, criado_em desc);

alter table public.mural_paredes enable row level security;
alter table public.mural_itens enable row level security;
create policy "dono lê" on public.mural_paredes for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.mural_paredes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.mural_paredes for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.mural_paredes for delete to authenticated using ((select auth.uid()) = user_id);
create policy "dono lê" on public.mural_itens for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.mural_itens for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.mural_itens for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.mural_itens for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.mural_paredes, public.mural_itens to authenticated, service_role;
