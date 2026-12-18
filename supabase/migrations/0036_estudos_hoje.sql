-- Estudos (M1), fase E6: "Para estudar" (links guardados pelo Atalho ou pelo +), blocos de estudo planejados
-- (viram aviso no push e aparecem na Agenda) e a ligação aula ↔ tarefa ("virar tarefa", que fecha ao concluir).

create table if not exists public.estudos_para_estudar (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  url text not null check (length(url) between 8 and 1000),
  titulo text check (length(titulo) <= 300),
  criado_em timestamptz not null default now()
);

create table if not exists public.estudos_blocos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  curso_id uuid not null references public.estudos_cursos on delete cascade,
  data date not null,
  hora time,
  minutos int not null default 30 check (minutos between 5 and 600),
  criado_em timestamptz not null default now()
);
create index if not exists estudos_blocos_data on public.estudos_blocos (user_id, data);

alter table public.estudos_aulas add column if not exists tarefa_id uuid references public.tarefas on delete set null;

do $$
declare t text;
begin
  foreach t in array array['estudos_para_estudar', 'estudos_blocos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;
