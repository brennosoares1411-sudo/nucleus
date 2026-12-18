-- M18 Sala de teclado · T1: músicas para aprender. A cifra fica em ChordPro ("# Seção" + [Acorde]),
-- `duracoes` guarda as batidas de cada acorde (na ordem da cifra) e `melodia` as notas [{b, d, n, dedo}].
create table public.teclado_musicas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 120),
  artista text check (artista is null or char_length(artista) <= 120),
  tom text check (tom is null or char_length(tom) <= 4),
  bpm numeric(5, 1) not null default 90 check (bpm between 30 and 260),
  compasso smallint not null default 4 check (compasso between 2 and 12),
  letra text not null default '' check (char_length(letra) <= 30000),
  duracoes jsonb not null default '[]'::jsonb check (jsonb_typeof(duracoes) = 'array'),
  melodia jsonb not null default '[]'::jsonb check (jsonb_typeof(melodia) = 'array'),
  estado smallint not null default 0 check (estado between 0 and 3),
  estudio_id uuid references public.estudio_musicas on delete set null,
  criada_em timestamptz not null default now(),
  mexida_em timestamptz not null default now()
);
create index teclado_musicas_dono on public.teclado_musicas (user_id, mexida_em desc);

alter table public.teclado_musicas enable row level security;
create policy "dono lê" on public.teclado_musicas for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.teclado_musicas for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.teclado_musicas for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.teclado_musicas for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.teclado_musicas to authenticated, service_role;
