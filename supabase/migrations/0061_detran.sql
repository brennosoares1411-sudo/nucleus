-- Simulado do Detran (dentro de Estudos): cada prova ou treino feito e as respostas.
-- As questões ficam no app (public/detran/questoes.json); aqui só o id de cada uma. O id da sessão nasce no aparelho,
-- para o mesmo simulado não entrar duas vezes quando a rede cai no meio do envio.

create table if not exists public.detran_sessoes (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  modo text not null check (modo in ('prova', 'tema', 'erros', 'placas', 'banco')),
  tema smallint check (tema between 1 and 4),
  iniciado_em timestamptz not null,
  terminado_em timestamptz not null,
  segundos int not null default 0 check (segundos >= 0),
  certas int not null default 0 check (certas >= 0),
  total int not null check (total between 1 and 200)
);
create index if not exists detran_sessoes_dono on public.detran_sessoes (user_id, terminado_em desc);

create table if not exists public.detran_respostas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  sessao_id uuid not null references public.detran_sessoes on delete cascade,
  ordem smallint not null check (ordem >= 0),
  questao text not null check (length(questao) between 2 and 20),
  marcada smallint check (marcada between 0 and 3), -- 0 = a certa, 1 a 3 = errada, null = em branco
  certa boolean not null,
  em timestamptz not null,
  unique (sessao_id, ordem)
);
create index if not exists detran_respostas_dono on public.detran_respostas (user_id, em, id);

do $$
declare t text;
begin
  foreach t in array array['detran_sessoes', 'detran_respostas'] loop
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
