-- Descobrir: as contas da IA (para não perguntar de novo) e a seleção de cada dia. A receita em si não é guardada aqui.
create table if not exists public.descobertas (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  u text not null check (length(u) <= 220),  -- "123-nome-da-receita" no TudoGostoso
  est jsonb not null,                        -- {kcal, prot, min, fit, certo}
  criado_em timestamptz not null default now(),
  primary key (user_id, u)
);
create table if not exists public.descobrir_dia (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  data date not null,
  itens jsonb not null default '[]',
  primary key (user_id, data)
);
do $$ declare t text; begin
  foreach t in array array['descobertas', 'descobrir_dia'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "dono lê" on public.%I', t);
    execute format('drop policy if exists "dono cria" on public.%I', t);
    execute format('drop policy if exists "dono altera" on public.%I', t);
    execute format('drop policy if exists "dono apaga" on public.%I', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;
notify pgrst, 'reload schema';
