-- Roteiro de testes (temporário): o que passou, o que falhou e a nota de cada passo do TESTES.md.
-- Pode ser apagado depois da fase 9 (drop table public.testes_progresso).
create table public.testes_progresso (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  fase int not null check (fase between 0 and 99),   -- 0 = "Para buscar antes de testar"
  item int not null check (item >= 1),
  estado text not null check (estado in ('passou', 'falhou', 'pulei')),
  nota text,
  atualizado_em timestamptz not null default now(),
  unique (user_id, fase, item)
);

alter table public.testes_progresso enable row level security;
create policy "dono lê" on public.testes_progresso for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.testes_progresso for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.testes_progresso for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.testes_progresso for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.testes_progresso to authenticated, service_role;
