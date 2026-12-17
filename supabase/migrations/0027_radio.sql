-- Rádio (M38), 17/12: podcasts, rádios ao vivo e audiolivros do LibriVox. Player próprio que continua de onde parou
-- entre o PC e o iPhone (a posição fica no banco), fila de episódios, recortes de 30 s com nota e horas ouvidas por programa.
create table if not exists public.radio_programas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  tipo text not null check (tipo in ('podcast', 'radio', 'audiolivro')),
  titulo text not null check (length(trim(titulo)) > 0 and length(titulo) <= 200),
  autor text check (length(autor) <= 200),
  capa text check (length(capa) <= 600),
  fonte text not null check (length(fonte) <= 800),        -- feed RSS, endereço do stream ou id do LibriVox
  ouvido_s int not null default 0 check (ouvido_s >= 0),    -- segundos ouvidos no total
  atualizado_em timestamptz,                                -- última leitura do feed
  criado_em timestamptz not null default now(),
  unique (user_id, tipo, fonte)
);
create table if not exists public.radio_episodios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  programa_id uuid not null references public.radio_programas on delete cascade,
  guid text not null check (length(guid) <= 500),
  titulo text not null check (length(titulo) <= 300),
  audio text not null check (length(audio) <= 1000),
  publicado_em timestamptz,
  capitulo int,                                             -- audiolivro: ordem do capítulo
  duracao int check (duracao >= 0),                          -- segundos
  pos int not null default 0 check (pos >= 0),               -- onde parou, em segundos
  terminado boolean not null default false,
  fila int,                                                  -- posição na fila; vazio = fora da fila
  ouvido_em timestamptz,                                     -- última vez que tocou (para "continuar")
  unique (programa_id, guid)
);
create index if not exists radio_episodios_prog on public.radio_episodios (programa_id, publicado_em desc);
create index if not exists radio_episodios_fila on public.radio_episodios (user_id, fila) where fila is not null;
create table if not exists public.radio_recortes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  episodio_id uuid not null references public.radio_episodios on delete cascade,
  inicio int not null check (inicio >= 0),
  fim int not null check (fim > inicio),
  nota text check (length(nota) <= 1000),
  criado_em timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['radio_programas', 'radio_episodios', 'radio_recortes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;

-- Soma segundos ouvidos sem corrida entre o PC e o iPhone.
create or replace function public.radio_ouvir(p uuid, segundos int) returns void language sql security invoker set search_path = '' as $$
  update public.radio_programas set ouvido_s = ouvido_s + least(greatest(segundos, 0), 120) where id = p and user_id = (select auth.uid());
$$;
grant execute on function public.radio_ouvir(uuid, int) to authenticated;
