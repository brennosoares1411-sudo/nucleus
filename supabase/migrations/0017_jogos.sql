-- Fase 9, etapa 6 (Cultura): Jogos. Base do IGDB (via Twitch); estados como os filmes. Capa e fundo são image_id do IGDB.
create table if not exists public.jogos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  igdb_id int,                                   -- vazio = cadastrado à mão
  titulo text not null check (length(trim(titulo)) > 0),
  ano int,
  capa text,                                     -- image_id da capa no IGDB
  fundo text,                                    -- image_id de uma arte ou captura (a TV mostra)
  generos text[] not null default '{}',
  estudio text,
  resumo text,
  onde text,                                     -- Epic Games, Steam, Riot...
  estado text not null default 'quero' check (estado in ('quero', 'jogando', 'zerei', 'aband')),
  nota int check (nota between 1 and 5),
  horas numeric(6, 1) check (horas >= 0),
  comentario text,
  zerado_em date,
  indicou_id uuid references public.pessoas on delete set null,
  indicado_para uuid[] not null default '{}',
  criado_em timestamptz not null default now(),
  unique (user_id, igdb_id)
);

do $$
declare t text;
begin
  foreach t in array array['jogos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;
