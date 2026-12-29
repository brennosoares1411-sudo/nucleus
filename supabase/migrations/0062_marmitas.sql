-- Marmitas: o que foi (ou vai ser) cozido por partes, quantas são e até quando valem. As refeições apontam para ela.
create table if not exists public.marmitas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  data date not null,                  -- dia de cozinhar
  itens jsonb not null default '[]',   -- partes: [{l: lugar, r: id da receita} ou {l: lugar, t: "só o nome"}]
  n int not null check (n between 1 and 60),
  ajuste int not null default 0,       -- correção com − e +
  vence date not null,
  criado_em timestamptz not null default now()
);
create index if not exists marmitas_user_data on public.marmitas (user_id, data);
alter table public.marmitas enable row level security;
drop policy if exists "dono lê" on public.marmitas;
drop policy if exists "dono cria" on public.marmitas;
drop policy if exists "dono altera" on public.marmitas;
drop policy if exists "dono apaga" on public.marmitas;
create policy "dono lê" on public.marmitas for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.marmitas for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.marmitas for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.marmitas for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.marmitas to authenticated, service_role;

alter table public.refeicoes add column if not exists marmita_id uuid references public.marmitas on delete set null;
-- O que passou conta como comido sozinho; "Não comi" desfaz.
alter table public.refeicoes add column if not exists nao_comi boolean not null default false;
notify pgrst, 'reload schema';
