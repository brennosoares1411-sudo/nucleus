-- Estúdio · S3 Rimas: a sua lista de palavras para rimar (as do dicionário ficam em public/estudio/rimas).
-- perfeita e toante são a terminação calculada por lib/rimas.ts, para achar as que rimam sem varrer tudo.

create table public.estudio_minhas_rimas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  palavra text not null check (char_length(palavra) between 1 and 60),
  perfeita text not null default '',
  toante text not null default '',
  criada_em timestamptz not null default now(),
  unique (user_id, palavra)
);
create index estudio_minhas_rimas_toante on public.estudio_minhas_rimas (user_id, toante);

alter table public.estudio_minhas_rimas enable row level security;
create policy "dono lê" on public.estudio_minhas_rimas for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.estudio_minhas_rimas for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.estudio_minhas_rimas for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.estudio_minhas_rimas for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.estudio_minhas_rimas to authenticated, service_role;
