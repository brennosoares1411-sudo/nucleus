-- Guia gastronômico (M24), 17/12: a camada "Comer" dentro de Lugares.
-- Lugar de comer ganha talheres (1 a 3, as estrelas são suas), ocasiões, cozinha, horário (formato do OpenStreetMap),
-- preço por pessoa e o link de quem indicou (vídeo, post). Pratos são guardados por lugar, com veredito.
alter table public.lugares add column if not exists talheres smallint check (talheres between 1 and 3);
alter table public.lugares add column if not exists ocasioes text[] not null default '{}';
alter table public.lugares add column if not exists cozinha text check (length(cozinha) <= 40);
alter table public.lugares add column if not exists horario text check (length(horario) <= 300);
alter table public.lugares add column if not exists preco_pessoa numeric(8, 2) check (preco_pessoa >= 0);
alter table public.lugares add column if not exists indicacao_link text check (length(indicacao_link) <= 600);

create table if not exists public.pratos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  lugar_id uuid not null references public.lugares on delete cascade,
  nome text not null check (length(trim(nome)) > 0 and length(nome) <= 120),
  categoria text check (length(categoria) <= 40),          -- hambúrguer, pastel, ramen: é o que monta o ranking
  nota smallint check (nota between 1 and 5),
  veredito text not null default 'bom' check (veredito in ('sempre', 'bom', 'nunca')),
  preco numeric(8, 2) check (preco >= 0),
  notas text check (length(notas) <= 1000),
  criado_em timestamptz not null default now()
);
create index if not exists pratos_lugar on public.pratos (lugar_id);
alter table public.pratos enable row level security;
create policy "dono lê" on public.pratos for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.pratos for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.pratos for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.pratos for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.pratos to authenticated, service_role;
