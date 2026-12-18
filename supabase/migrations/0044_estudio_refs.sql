-- M2 Estúdio · S9: referências (Spotify ou YouTube) de uma música, com o ponto, nota, etiqueta e o bloco.
create table public.estudio_referencias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  musica_id uuid not null references public.estudio_musicas on delete cascade,
  bloco_id uuid references public.estudio_blocos on delete set null,
  fonte text not null check (fonte in ('spotify', 'youtube')),
  externo text not null check (externo ~ '^[A-Za-z0-9_-]{6,40}$'),
  titulo text check (titulo is null or char_length(titulo) <= 200),
  artista text check (artista is null or char_length(artista) <= 200),
  capa text check (capa is null or capa like 'https://%'),
  tempo numeric(7, 1) not null default 0 check (tempo between 0 and 36000),
  etiqueta text check (etiqueta is null or char_length(etiqueta) <= 30),
  nota text check (nota is null or char_length(nota) <= 1000),
  criada_em timestamptz not null default now()
);
create index estudio_referencias_musica on public.estudio_referencias (musica_id, criada_em);

alter table public.estudio_referencias enable row level security;
create policy "dono lê" on public.estudio_referencias for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.estudio_referencias for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.estudio_referencias for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.estudio_referencias for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.estudio_referencias to authenticated, service_role;
