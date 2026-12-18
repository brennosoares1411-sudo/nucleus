-- M18 Sala de teclado · T5: gravação do mês. O áudio é uma fita do Estúdio (mesma fila e mesmo Drive) com papel
-- "teclado", para não aparecer na parede de Fitas; esta tabela liga a fita à música e ao mês.
alter table public.estudio_fitas drop constraint if exists estudio_fitas_papel_check;
alter table public.estudio_fitas add constraint estudio_fitas_papel_check
  check (papel is null or papel in ('beat', 'voz', 'bounce', 'mix', 'master', 'teclado'));

create table public.teclado_gravacoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  musica_id uuid not null references public.teclado_musicas on delete cascade,
  fita_id uuid not null unique,
  mes date not null check (extract(day from mes) = 1),
  duracao numeric(7, 1) check (duracao is null or duracao between 0 and 3600),
  nota text check (nota is null or char_length(nota) <= 300),
  criada_em timestamptz not null default now()
);
create index teclado_gravacoes_musica on public.teclado_gravacoes (musica_id, mes);

alter table public.teclado_gravacoes enable row level security;
create policy "dono lê" on public.teclado_gravacoes for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.teclado_gravacoes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.teclado_gravacoes for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.teclado_gravacoes for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.teclado_gravacoes to authenticated, service_role;
