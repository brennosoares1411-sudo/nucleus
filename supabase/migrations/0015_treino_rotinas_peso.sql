-- Fase 9, etapa 5 (Treino): rotinas do Hevy espelhadas (o Hevy é a fonte da verdade; o Nucleus edita e grava lá),
-- peso corporal e o equipamento de cada exercício (para os substitutos). Plano ABC, metas e aparelhos ficam em preferencias.treino.
create table if not exists public.hevy_rotinas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  hevy_id text not null,
  titulo text not null,
  pasta text,
  exercicios jsonb not null default '[]',
  atualizado_em timestamptz,
  unique (user_id, hevy_id)
);
create table if not exists public.peso_corporal (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  data date not null,
  kg numeric(5, 2) not null check (kg between 20 and 400),
  unique (user_id, data)
);
alter table public.hevy_exercicios add column if not exists equipamento text;

do $$
declare t text;
begin
  foreach t in array array['hevy_rotinas', 'peso_corporal'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;
