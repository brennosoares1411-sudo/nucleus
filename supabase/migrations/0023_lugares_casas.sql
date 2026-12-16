-- Pessoas e Lugares, 16/12: categorias livres (nome, ícone e cor) e a casa de alguém ligada à ficha da pessoa.
-- Uma pessoa pode ter mais de uma casa (vários lugares com o mesmo pessoa_id). O endereço de casa nunca sai do Nucleus.
create table if not exists public.lugar_categorias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  icone text not null default 'map-pin',
  cor text not null default '#2dd2bf' check (cor ~ '^#[0-9a-fA-F]{6}$'),
  criado_em timestamptz not null default now(),
  unique (user_id, nome)
);
alter table public.lugar_categorias enable row level security;
create policy "dono lê" on public.lugar_categorias for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.lugar_categorias for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.lugar_categorias for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.lugar_categorias for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.lugar_categorias to authenticated, service_role;

alter table public.lugares add column if not exists pessoa_id uuid references public.pessoas on delete set null;
create index if not exists lugares_pessoa on public.lugares (pessoa_id) where pessoa_id is not null;
