-- M2 Estúdio · S6: fitas (ideias gravadas ou escritas). O áudio fica no Google Drive do usuário,
-- na pasta "Nucleus Estúdio" (o id dela vai em preferencias.estudio.pasta). Aqui só os metadados e os picos da onda.
-- O id da fita nasce no aparelho (fila offline): o mesmo id é usado aqui e no nome do arquivo no Drive.

create table public.estudio_fitas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  musica_id uuid references public.estudio_musicas on delete set null,
  tipo text not null check (tipo in ('audio', 'texto')),
  titulo text not null check (char_length(titulo) between 1 and 120),
  texto text check (texto is null or char_length(texto) <= 20000),
  origem text not null default 'nucleus' check (origem in ('nucleus', 'importada', 'whats')),
  duracao numeric(7, 2) check (duracao is null or duracao between 0 and 3600),
  mime text check (mime is null or char_length(mime) <= 80),
  tamanho bigint check (tamanho is null or tamanho between 0 and 209715200),
  picos smallint[] not null default '{}' check (cardinality(picos) <= 1000),
  drive_id text check (drive_id is null or drive_id ~ '^[A-Za-z0-9_-]{10,200}$'),
  envio text check (envio is null or envio like 'https://www.googleapis.com/upload/drive/%'),
  criada_em timestamptz not null default now(),
  check (tipo = 'audio' or texto is not null)
);
create index estudio_fitas_musica on public.estudio_fitas (musica_id);
create index estudio_fitas_criada on public.estudio_fitas (user_id, criada_em desc);

alter table public.estudio_fitas enable row level security;
create policy "dono lê" on public.estudio_fitas for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.estudio_fitas for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.estudio_fitas for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.estudio_fitas for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.estudio_fitas to authenticated, service_role;
